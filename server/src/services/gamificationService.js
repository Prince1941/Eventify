import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Attendance } from '../models/Attendance.js';
import { Badge } from '../models/Badge.js';
import { Event } from '../models/Event.js';
import { GamificationConfig } from '../models/GamificationConfig.js';
import { PointTransaction } from '../models/PointTransaction.js';
import { User } from '../models/User.js';
import { UserBadge } from '../models/UserBadge.js';
import { VolunteerApplication } from '../models/VolunteerApplication.js';
import { createAndDispatchNotification } from './notificationService.js';

const PRESET_BADGES = [
  {
    code: 'first_event',
    name: 'First Event',
    description: 'Verified check-in at your first campus event.',
    icon: 'sparkles',
    color: 'indigo',
    category: 'attendance',
    criteriaType: 'events_attended',
    threshold: 1,
    requirementText: 'Attend 1 verified event',
  },
  {
    code: 'event_explorer',
    name: 'Event Explorer',
    description: 'Verified attendance across 3 or more campus events.',
    icon: 'compass',
    color: 'sky',
    category: 'attendance',
    criteriaType: 'events_attended',
    threshold: 3,
    requirementText: 'Attend 3 verified events',
  },
  {
    code: 'active_participant',
    name: 'Active Participant',
    description: 'Earned at least 50 engagement points across Eventify.',
    icon: 'flame',
    color: 'amber',
    category: 'attendance',
    criteriaType: 'total_points',
    threshold: 50,
    requirementText: 'Accumulate 50 engagement points',
  },
  {
    code: 'super_volunteer',
    name: 'Super Volunteer',
    description: 'Completed an approved campus event volunteer assignment.',
    icon: 'heart-handshake',
    color: 'emerald',
    category: 'volunteer',
    criteriaType: 'volunteer_completed',
    threshold: 1,
    requirementText: 'Complete 1 verified volunteer assignment',
  },
  {
    code: 'team_player',
    name: 'Team Player',
    description: 'Checked in and participated as part of a registered team.',
    icon: 'users',
    color: 'violet',
    category: 'team',
    criteriaType: 'team_events_attended',
    threshold: 1,
    requirementText: 'Attend 1 verified team event',
  },
  {
    code: 'competition_winner',
    name: 'Competition Winner',
    description: 'Awarded for winning an official campus event competition.',
    icon: 'trophy',
    color: 'amber',
    category: 'competition',
    criteriaType: 'competition_wins',
    threshold: 1,
    requirementText: 'Win 1 campus event competition',
  },
];

export async function getOrCreateGamificationConfig() {
  let config = await GamificationConfig.findOne({ key: 'default' });
  if (!config) {
    config = await GamificationConfig.create({ key: 'default' });
  }
  return config;
}

export async function ensureGamificationSeeded() {
  await getOrCreateGamificationConfig();
  for (const preset of PRESET_BADGES) {
    await Badge.updateOne(
      { code: preset.code },
      { $setOnInsert: preset },
      { upsert: true }
    );
  }
}

export async function updateGamificationConfig(body = {}) {
  const config = await getOrCreateGamificationConfig();
  for (const field of [
    'attendancePoints',
    'volunteerPoints',
    'competitionWinnerPoints',
    'challengePoints',
  ]) {
    if (body[field] !== undefined) {
      const val = Number(body[field]);
      if (!Number.isFinite(val) || val < 0) {
        throw new ApiError(400, `${field} must be a non-negative number.`);
      }
      config[field] = Math.round(val);
    }
  }
  if (body.currentSemester !== undefined && String(body.currentSemester).trim()) {
    config.currentSemester = String(body.currentSemester).trim();
  }
  await config.save();
  return config;
}

async function computeUserEligibilityMetrics(user) {
  const email = user.email.toLowerCase();
  const [verifiedAttendances, volunteerCompletedCount, pointRows] =
    await Promise.all([
      Attendance.find({
        participantEmail: email,
        status: { $in: ['present', 'checked-in'] },
      }).select('eventId registrationType'),
      VolunteerApplication.countDocuments({
        userId: user._id,
        completionVerified: true,
        status: 'completed',
      }),
      PointTransaction.find({ userId: user._id }).select('points sourceType'),
    ]);

  const distinctEventsAttended = new Set(
    verifiedAttendances.map((a) => a.eventId.toString())
  ).size;
  const distinctTeamEvents = new Set(
    verifiedAttendances
      .filter((a) => a.registrationType === 'team')
      .map((a) => a.eventId.toString())
  ).size;
  const totalPoints = pointRows.reduce((sum, p) => sum + (p.points || 0), 0);
  const competitionWins = pointRows.filter(
    (p) => p.sourceType === 'competition'
  ).length;

  return {
    events_attended: distinctEventsAttended,
    volunteer_completed: volunteerCompletedCount,
    team_events_attended: distinctTeamEvents,
    total_points: totalPoints,
    competition_wins: competitionWins,
  };
}

export async function evaluateBadgesForUser(userId) {
  await ensureGamificationSeeded();
  const user = await User.findById(userId);
  if (!user || user.role !== 'student') return [];

  const [activeBadges, existingUserBadges, metrics] = await Promise.all([
    Badge.find({ isActive: true }),
    UserBadge.find({ userId: user._id }).select('badgeId'),
    computeUserEligibilityMetrics(user),
  ]);

  const ownedSet = new Set(
    existingUserBadges.map((ub) => ub.badgeId.toString())
  );
  const newlyAwarded = [];

  for (const badge of activeBadges) {
    if (ownedSet.has(badge._id.toString())) continue;
    if (badge.criteriaType === 'manual') continue;

    const currentVal = Number(metrics[badge.criteriaType] || 0);
    if (currentVal < (badge.threshold || 1)) continue;

    try {
      const earned = await UserBadge.create({
        userId: user._id,
        badgeId: badge._id,
        badgeCode: badge.code,
        awardedType: 'automatic',
        reason: badge.requirementText || badge.description,
      });
      newlyAwarded.push(earned);

      await createAndDispatchNotification({
        userId: user._id,
        type: 'badge',
        category: 'badge',
        title: `Achievement Badge Unlocked: ${badge.name}`,
        message: `Congratulations! You earned the "${badge.name}" badge (${badge.description}).`,
        actionUrl: '/student/badges',
        actionLabel: 'View My Badges',
        eventKey: `badge:${badge._id.toString()}`,
        isCritical: false,
        sendEmail: false,
      });
    } catch (err) {
      if (err?.code !== 11000) throw err;
    }
  }

  return newlyAwarded;
}

export async function awardPointsIdempotent({
  userId,
  studentEmail,
  sourceType,
  sourceKey,
  eventId = null,
  points,
  reason,
  awardedBy = null,
  now = new Date(),
}) {
  if (!userId || !sourceKey || !points || points <= 0) return null;
  const alreadyAwarded = await PointTransaction.exists({ userId, sourceKey });
  if (alreadyAwarded) {
    return null;
  }
  const config = await getOrCreateGamificationConfig();
  const monthKey = now.toISOString().slice(0, 7);
  const semesterKey = config.currentSemester || '2026-S2';

  try {
    const tx = await PointTransaction.create({
      userId,
      studentEmail: String(studentEmail || '').toLowerCase(),
      sourceType,
      sourceKey,
      eventId,
      points,
      reason,
      monthKey,
      semesterKey,
      awardedBy,
    });
    await evaluateBadgesForUser(userId);
    return tx;
  } catch (err) {
    if (err?.code === 11000) {
      // Duplicate points prevented cleanly
      return null;
    }
    throw err;
  }
}

export async function recordAttendanceEngagement({
  eventId,
  participantEmail,
}) {
  if (!eventId || !participantEmail) return null;
  const email = String(participantEmail).trim().toLowerCase();
  const user = await User.findOne({ email, role: 'student' });
  if (!user) return null;

  const [config, event] = await Promise.all([
    getOrCreateGamificationConfig(),
    Event.findById(eventId).select('title'),
  ]);

  return awardPointsIdempotent({
    userId: user._id,
    studentEmail: user.email,
    sourceType: 'attendance',
    sourceKey: `attendance:${eventId.toString()}`,
    eventId,
    points: config.attendancePoints,
    reason: `Verified attendance at "${event?.title || 'Campus Event'}"`,
  });
}

export async function recordVolunteerEngagement({
  userId,
  studentEmail,
  applicationId,
  eventId,
  roleName,
  eventTitle,
}) {
  const config = await getOrCreateGamificationConfig();
  return awardPointsIdempotent({
    userId,
    studentEmail,
    sourceType: 'volunteer',
    sourceKey: `volunteer:${applicationId.toString()}`,
    eventId,
    points: config.volunteerPoints,
    reason: `Completed verified volunteer duty (${roleName}) for "${eventTitle || 'Campus Event'}"`,
  });
}

export async function awardSpecialPointsAdmin(body, adminUser) {
  const { studentId, email, sourceType = 'competition', eventId = null, reason } = body;
  if (!['competition', 'challenge', 'manual'].includes(sourceType)) {
    throw new ApiError(400, 'Invalid point sourceType (competition, challenge, manual).');
  }

  let targetUser = null;
  if (studentId && mongoose.Types.ObjectId.isValid(studentId)) {
    targetUser = await User.findById(studentId);
  } else if (email) {
    targetUser = await User.findOne({
      email: String(email).trim().toLowerCase(),
    });
  }
  if (!targetUser || targetUser.role !== 'student') {
    throw new ApiError(404, 'Target student account not found.');
  }

  const config = await getOrCreateGamificationConfig();
  const defaultPts =
    sourceType === 'competition'
      ? config.competitionWinnerPoints
      : sourceType === 'challenge'
        ? config.challengePoints
        : 10;

  const points = Number(body.points ?? defaultPts);
  if (!Number.isFinite(points) || points < 1) {
    throw new ApiError(400, 'Points must be a positive number.');
  }

  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 3) {
    throw new ApiError(400, 'A short reason is required for awarding points.');
  }

  const resolvedEventId =
    eventId && mongoose.Types.ObjectId.isValid(eventId) ? eventId : null;
  const sourceKey =
    body.sourceKey ||
    (resolvedEventId && sourceType === 'competition'
      ? `competition:${resolvedEventId.toString()}`
      : `${sourceType}:${Date.now()}:${Math.random().toString(36).slice(2, 6)}`);

  const tx = await awardPointsIdempotent({
    userId: targetUser._id,
    studentEmail: targetUser.email,
    sourceType,
    sourceKey,
    eventId: resolvedEventId,
    points,
    reason: cleanReason,
    awardedBy: adminUser._id,
  });

  if (!tx) {
    throw new ApiError(
      409,
      'Duplicate points entry prevented for this achievement.'
    );
  }

  await createAndDispatchNotification({
    userId: targetUser._id,
    type: 'leaderboard',
    category: 'leaderboard',
    title: `+${points} Leaderboard Points Awarded!`,
    message: `You earned ${points} points: ${cleanReason}.`,
    actionUrl: '/student/leaderboard',
    actionLabel: 'View Leaderboard',
    relatedEventId: resolvedEventId,
    isCritical: false,
    sendEmail: false,
  });

  return tx;
}

export async function getLeaderboard(filters = {}, requester) {
  await ensureGamificationSeeded();
  const config = await getOrCreateGamificationConfig();

  const view = String(filters.view || 'overall').toLowerCase();
  const match = {};
  if (view === 'monthly') {
    match.monthKey =
      String(filters.month || '').trim() || new Date().toISOString().slice(0, 7);
  } else if (view === 'semester') {
    match.semesterKey =
      String(filters.semester || '').trim() || config.currentSemester;
  }

  const txRows = await PointTransaction.find(match).select('userId points');
  const pointsByUser = new Map();
  for (const row of txRows) {
    const uid = row.userId.toString();
    pointsByUser.set(uid, (pointsByUser.get(uid) || 0) + (row.points || 0));
  }

  const studentQuery = { role: 'student' };
  if (
    view === 'department' &&
    filters.department &&
    filters.department !== 'All'
  ) {
    studentQuery.department = filters.department;
  }
  if (view === 'year' && filters.academicYear && filters.academicYear !== 'All') {
    studentQuery.year = filters.academicYear;
  }

  const [students, userBadges] = await Promise.all([
    User.find(studentQuery).select(
      'name department year leaderboardPrivacy'
    ),
    UserBadge.find().populate('badgeId', 'code name icon color category'),
  ]);

  const badgesByUser = new Map();
  for (const ub of userBadges) {
    if (!ub.badgeId) continue;
    const uid = ub.userId.toString();
    if (!badgesByUser.has(uid)) badgesByUser.set(uid, []);
    badgesByUser.get(uid).push({
      id: ub.badgeId._id.toString(),
      code: ub.badgeId.code,
      name: ub.badgeId.name,
      icon: ub.badgeId.icon,
      color: ub.badgeId.color,
    });
  }

  const isAdmin = requester?.role === 'admin';
  const requesterId = requester?._id?.toString();

  const ranked = students
    .map((student) => {
      const uid = student._id.toString();
      const totalPoints = pointsByUser.get(uid) || 0;
      const isSelf = requesterId === uid;
      const showName =
        isAdmin || isSelf || student.leaderboardPrivacy?.showName !== false;
      const showDept =
        isAdmin ||
        isSelf ||
        student.leaderboardPrivacy?.showDepartment !== false;

      return {
        userId: uid,
        displayName: showName
          ? student.name
          : `Campus Member #${uid.slice(-4).toUpperCase()}`,
        department: showDept ? student.department || 'General' : 'Private',
        academicYear: student.year || '',
        totalPoints,
        badges: badgesByUser.get(uid) || [],
        isCurrentUser: isSelf,
      };
    })
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) {
        return b.totalPoints - a.totalPoints;
      }
      return b.badges.length - a.badges.length;
    })
    .map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 20));
  const skip = (page - 1) * limit;

  return {
    view,
    config,
    entries: ranked.slice(skip, skip + limit),
    totalCount: ranked.length,
    page,
    totalPages: Math.max(1, Math.ceil(ranked.length / limit)),
    myStanding: ranked.find((r) => r.isCurrentUser) || null,
  };
}

export async function getMyPointsAndPrivacy(user) {
  await ensureGamificationSeeded();
  const [transactions, freshUser] = await Promise.all([
    PointTransaction.find({ userId: user._id })
      .populate('eventId', 'title date category')
      .sort({ createdAt: -1 })
      .limit(100),
    User.findById(user._id).select('leaderboardPrivacy'),
  ]);

  const totalPoints = transactions.reduce((s, t) => s + (t.points || 0), 0);
  return {
    totalPoints,
    transactions,
    privacy: freshUser?.leaderboardPrivacy || {
      showName: true,
      showDepartment: true,
    },
  };
}

export async function updateMyLeaderboardPrivacy(user, body = {}) {
  const updates = {};
  if (body.showName !== undefined) {
    updates['leaderboardPrivacy.showName'] = Boolean(body.showName);
  }
  if (body.showDepartment !== undefined) {
    updates['leaderboardPrivacy.showDepartment'] = Boolean(body.showDepartment);
  }
  if (Object.keys(updates).length === 0) {
    const current = await User.findById(user._id).select('leaderboardPrivacy');
    return current?.leaderboardPrivacy || { showName: true, showDepartment: true };
  }

  const updated = await User.findByIdAndUpdate(
    user._id,
    { $set: updates },
    { new: true }
  ).select('leaderboardPrivacy');

  return updated.leaderboardPrivacy;
}

// ---------- Badges Service ----------

export async function listAllBadgesAdmin() {
  await ensureGamificationSeeded();
  const [badges, awardCounts] = await Promise.all([
    Badge.find().sort({ createdAt: 1 }),
    UserBadge.aggregate([
      { $group: { _id: '$badgeId', count: { $sum: 1 } } },
    ]),
  ]);
  const countMap = new Map(
    awardCounts.map((c) => [c._id.toString(), c.count])
  );
  return badges.map((b) => ({
    ...b.toJSON(),
    awardedCount: countMap.get(b._id.toString()) || 0,
  }));
}

export async function createBadgeAdmin(body, adminUser) {
  const name = String(body.name || '').trim();
  const description = String(body.description || '').trim();
  if (name.length < 2) throw new ApiError(400, 'Badge name is required.');
  if (description.length < 4) {
    throw new ApiError(400, 'Badge description is required.');
  }

  const code =
    String(body.code || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_') ||
    name.toLowerCase().replace(/[^a-z0-9]+/g, '_');

  try {
    return await Badge.create({
      code,
      name,
      description,
      icon: String(body.icon || 'award').trim(),
      color: String(body.color || 'indigo').trim(),
      category: body.category || 'special',
      criteriaType: body.criteriaType || 'manual',
      threshold: Math.max(1, Number(body.threshold) || 1),
      requirementText:
        String(body.requirementText || '').trim() || description,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      createdBy: adminUser._id,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new ApiError(409, `Badge code "${code}" already exists.`);
    }
    throw err;
  }
}

export async function updateBadgeAdmin(badgeId, body) {
  if (!mongoose.Types.ObjectId.isValid(badgeId)) {
    throw new ApiError(400, 'Invalid badge ID.');
  }
  const badge = await Badge.findById(badgeId);
  if (!badge) throw new ApiError(404, 'Badge not found.');

  for (const field of ['name', 'description', 'icon', 'color', 'requirementText']) {
    if (body[field] !== undefined) {
      badge[field] = String(body[field]).trim();
    }
  }
  if (body.category !== undefined) badge.category = body.category;
  if (body.criteriaType !== undefined) badge.criteriaType = body.criteriaType;
  if (body.threshold !== undefined) {
    badge.threshold = Math.max(1, Number(body.threshold) || 1);
  }
  if (body.isActive !== undefined) {
    badge.isActive = Boolean(body.isActive);
  }
  await badge.save();
  return badge;
}

export async function manuallyAwardBadgeAdmin(badgeId, body, adminUser) {
  if (!mongoose.Types.ObjectId.isValid(badgeId)) {
    throw new ApiError(400, 'Invalid badge ID.');
  }
  const badge = await Badge.findById(badgeId);
  if (!badge) throw new ApiError(404, 'Badge not found.');
  if (!badge.isActive) {
    throw new ApiError(400, 'Cannot award an inactive badge.');
  }

  let targetUser = null;
  if (body.studentId && mongoose.Types.ObjectId.isValid(body.studentId)) {
    targetUser = await User.findById(body.studentId);
  } else if (body.email) {
    targetUser = await User.findOne({
      email: String(body.email).trim().toLowerCase(),
    });
  }
  if (!targetUser || targetUser.role !== 'student') {
    throw new ApiError(404, 'Target student not found.');
  }

  const reason = String(body.reason || '').trim();
  if (reason.length < 3) {
    throw new ApiError(
      400,
      'A reason (at least 3 characters) is required when manually awarding a badge.'
    );
  }

  const alreadyHasBadge = await UserBadge.exists({
    userId: targetUser._id,
    badgeId: badge._id,
  });
  if (alreadyHasBadge) {
    throw new ApiError(409, 'This student has already earned this badge.');
  }

  try {
    const awarded = await UserBadge.create({
      userId: targetUser._id,
      badgeId: badge._id,
      badgeCode: badge.code,
      awardedType: 'manual',
      reason,
      awardedBy: adminUser._id,
    });

    await createAndDispatchNotification({
      userId: targetUser._id,
      type: 'badge',
      category: 'badge',
      title: `Special Badge Awarded: ${badge.name}`,
      message: `${adminUser.name} awarded you the "${badge.name}" badge: ${reason}.`,
      actionUrl: '/student/badges',
      actionLabel: 'View My Badges',
      eventKey: `badge:${badge._id.toString()}`,
      isCritical: false,
      sendEmail: false,
    });

    await awarded.populate('badgeId');
    return awarded;
  } catch (err) {
    if (err?.code === 11000) {
      throw new ApiError(409, 'This student has already earned this badge.');
    }
    throw err;
  }
}

export async function getMyBadgesOverview(studentUser) {
  await ensureGamificationSeeded();
  await evaluateBadgesForUser(studentUser._id);

  const [allActive, earnedRows, metrics] = await Promise.all([
    Badge.find({ isActive: true }).sort({ createdAt: 1 }),
    UserBadge.find({ userId: studentUser._id }).populate('badgeId'),
    computeUserEligibilityMetrics(studentUser),
  ]);

  const earnedByBadgeId = new Map(
    earnedRows
      .filter((r) => r.badgeId)
      .map((r) => [r.badgeId._id.toString(), r])
  );

  const earned = [];
  const locked = [];

  for (const badge of allActive) {
    const ub = earnedByBadgeId.get(badge._id.toString());
    const progressValue = Number(metrics[badge.criteriaType] || 0);
    if (ub) {
      earned.push({
        ...badge.toJSON(),
        awardedAt: ub.awardedAt,
        awardedType: ub.awardedType,
        reason: ub.reason,
      });
    } else {
      locked.push({
        ...badge.toJSON(),
        currentProgress: progressValue,
      });
    }
  }

  return { earned, locked, metrics };
}
