import crypto from 'node:crypto';
import { getEnv } from '../config/env.js';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { TeamFormation } from '../models/TeamFormation.js';
import { TeamInvitation } from '../models/TeamInvitation.js';
import { TeamProfile } from '../models/TeamProfile.js';
import { User } from '../models/User.js';
import { WaitlistEntry } from '../models/WaitlistEntry.js';
import { findEventByIdOrLegacy } from './eventService.js';
import {
  createAndDispatchNotification,
  notifyAllAdmins,
} from './notificationService.js';
import { syncEventParticipantCount } from './registrationService.js';

let customTeamLlmClient = null;

export function setTeamLlmClientForTesting(fn) {
  customTeamLlmClient = fn;
}

export function resetTeamLlmClientForTesting() {
  customTeamLlmClient = null;
}

function normalizeStringArray(input, max = 12) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(',')
      : [];
  const seen = new Set();
  const out = [];
  for (const raw of arr) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean.slice(0, 60));
    if (out.length >= max) break;
  }
  return out;
}

function sanitizeTeammatePublic(profileDoc) {
  if (!profileDoc) return null;
  return {
    userId: profileDoc.userId.toString(),
    displayName: profileDoc.displayName,
    department: profileDoc.department || '',
    academicYear: profileDoc.academicYear || '',
    skills: Array.isArray(profileDoc.skills) ? profileDoc.skills : [],
    interests: Array.isArray(profileDoc.interests) ? profileDoc.interests : [],
    preferredTopics: Array.isArray(profileDoc.preferredTopics)
      ? profileDoc.preferredTopics
      : [],
    preferredRole: profileDoc.preferredRole || 'Developer',
    availability: profileDoc.availability || 'Flexible',
    preferredTeamSize: Number(profileDoc.preferredTeamSize) || 4,
    bio: profileDoc.bio || '',
  };
}

function assertEventSupportsTeams(event) {
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }
  if (event.registrationType === 'individual') {
    throw new ApiError(
      400,
      `"${event.title}" is configured for individual participation only and does not support team matching.`
    );
  }
  if (['Cancelled', 'Completed', 'Past', 'Closed'].includes(event.status)) {
    throw new ApiError(
      400,
      `"${event.title}" is not currently open for team formation.`
    );
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  if (event.registrationDeadline && todayIso > event.registrationDeadline) {
    throw new ApiError(
      400,
      `Team registration deadline (${event.registrationDeadline}) has passed for "${event.title}".`
    );
  }
  if (event.date && todayIso > event.date) {
    throw new ApiError(400, `Event "${event.title}" has already passed.`);
  }
}

async function generateUniqueTeamCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 10; i += 1) {
    const code = `TEAM-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await TeamFormation.exists({ teamCode: code });
    if (!exists) return code;
  }
  return `TEAM-${year}-${Date.now().toString().slice(-6)}`;
}

async function generateUniqueRegCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 10; i += 1) {
    const code = `REG-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await Registration.exists({ registrationCode: code });
    if (!exists) return code;
  }
  return `REG-${year}-${Date.now().toString().slice(-6)}`;
}

async function hasActiveEventRegistration(userId, email, eventObjectId) {
  const lower = String(email || '').toLowerCase();
  const existing = await Registration.exists({
    eventId: eventObjectId,
    status: { $in: ['pending', 'approved'] },
    $or: [
      { submittedBy: userId },
      { submittedByEmail: lower },
      { 'participant.email': lower },
      { 'teamLeader.email': lower },
      { 'members.email': lower },
    ],
  });
  return Boolean(existing);
}

// ---------- 1. Team-Matching Profile (Opt-In + Removal) ----------

export async function getMyTeamProfile(user) {
  const existing = await TeamProfile.findOne({ userId: user._id });
  return existing || null;
}

export async function upsertMyTeamProfile(user, body = {}) {
  const existing = await TeamProfile.findOne({ userId: user._id });

  const optedIn =
    body.optedIn !== undefined
      ? Boolean(body.optedIn)
      : existing
        ? existing.optedIn
        : true;

  const validAvail = [
    'Weekdays',
    'Weekends',
    'Evenings',
    'Flexible',
    'Full-Time Hackathon',
  ];
  const availability = validAvail.includes(body.availability)
    ? body.availability
    : existing?.availability || 'Flexible';

  const preferredTeamSize = Math.min(
    10,
    Math.max(2, Number(body.preferredTeamSize ?? existing?.preferredTeamSize ?? 4))
  );

  const payload = {
    userId: user._id,
    optedIn,
    displayName: String(body.displayName || user.name).trim(),
    department: String(body.department ?? user.department ?? '').trim(),
    academicYear: String(
      body.academicYear ?? user.year ?? existing?.academicYear ?? ''
    ).trim(),
    skills:
      body.skills !== undefined
        ? normalizeStringArray(body.skills, 15)
        : existing?.skills || normalizeStringArray(user.skills, 15),
    interests:
      body.interests !== undefined
        ? normalizeStringArray(body.interests, 15)
        : existing?.interests || normalizeStringArray(user.interests, 15),
    preferredTopics:
      body.preferredTopics !== undefined
        ? normalizeStringArray(body.preferredTopics, 12)
        : existing?.preferredTopics || [],
    preferredRole:
      String(
        body.preferredRole ?? existing?.preferredRole ?? 'Full-Stack Developer'
      ).trim() || 'Full-Stack Developer',
    availability,
    preferredTeamSize,
    bio: String(body.bio ?? existing?.bio ?? '').trim().slice(0, 300),
  };

  return TeamProfile.findOneAndUpdate({ userId: user._id }, payload, {
    new: true,
    upsert: true,
    setDefaultsOnInsert: true,
  });
}

export async function removeOrDisableTeamProfile(user) {
  const deleted = await TeamProfile.findOneAndDelete({ userId: user._id });
  return { removed: Boolean(deleted) };
}

// ---------- 2. Explainable AI & Rule-Based Teammate Matching ----------

function computeCompatibility(myProfile, candidate, event) {
  const mySkills = new Set(
    (myProfile.skills || []).map((s) => s.trim().toLowerCase())
  );
  const candSkills = (candidate.skills || []).map((s) => s.trim());
  const complementarySkills = candSkills.filter(
    (s) => !mySkills.has(s.toLowerCase())
  );
  const sharedSkills = candSkills.filter((s) => mySkills.has(s.toLowerCase()));

  const myInterests = new Set(
    (myProfile.interests || []).map((s) => s.trim().toLowerCase())
  );
  const candInterests = candidate.interests || [];
  const sharedInterests = candInterests.filter((i) =>
    myInterests.has(i.trim().toLowerCase())
  );

  const myTopics = new Set(
    (myProfile.preferredTopics || []).map((t) => t.trim().toLowerCase())
  );
  const candTopics = candidate.preferredTopics || [];
  const sharedTopics = candTopics.filter((t) =>
    myTopics.has(t.trim().toLowerCase())
  );

  let score = 15;
  const reasons = [];

  // Complementary technical skills
  if (complementarySkills.length > 0) {
    score += Math.min(30, 15 + complementarySkills.length * 6);
    reasons.push(
      `Brings complementary skills (${complementarySkills.slice(0, 3).join(', ')})`
    );
  } else if (sharedSkills.length > 0) {
    score += 14;
    reasons.push(`Shares technical foundation in ${sharedSkills.slice(0, 2).join(', ')}`);
  }

  // Shared interests & topics
  if (sharedInterests.length > 0 || sharedTopics.length > 0) {
    score += Math.min(
      25,
      10 + sharedInterests.length * 7 + sharedTopics.length * 7
    );
    const highlights = [...sharedInterests, ...sharedTopics].slice(0, 2);
    reasons.push(`Shares interest in ${highlights.join(' & ')}`);
  }

  // Different preferred role encourages well-rounded teams
  const myRole = String(myProfile.preferredRole || '').trim().toLowerCase();
  const candRole = String(candidate.preferredRole || '').trim().toLowerCase();
  if (myRole && candRole && myRole !== candRole) {
    score += 18;
    reasons.push(
      `Complementary role (${candidate.preferredRole} alongside your ${myProfile.preferredRole})`
    );
  }

  // Availability alignment
  if (
    candidate.availability === myProfile.availability ||
    candidate.availability === 'Flexible' ||
    myProfile.availability === 'Flexible'
  ) {
    score += 10;
    reasons.push(`Compatible ${candidate.availability} availability`);
  }

  // Department & Academic Year signal
  if (
    myProfile.department &&
    candidate.department &&
    myProfile.department.toLowerCase() === candidate.department.toLowerCase()
  ) {
    score += 6;
  } else if (myProfile.department && candidate.department) {
    score += 7; // Interdisciplinary team bonus
  }

  if (
    myProfile.academicYear &&
    candidate.academicYear &&
    myProfile.academicYear === candidate.academicYear
  ) {
    score += 4;
  }

  // Preferred team size fits event rules
  const minSize = Math.max(2, Number(event.minTeamSize) || 2);
  const maxSize = Math.max(minSize, Number(event.maxTeamSize) || 4);
  if (
    candidate.preferredTeamSize >= minSize &&
    candidate.preferredTeamSize <= maxSize
  ) {
    score += 6;
  }

  const finalScore = Math.min(99, Math.max(20, score));
  const explanation =
    reasons.length > 0
      ? `${reasons.slice(0, 2).join('; ')}.`
      : `Available for ${event.title} (${candidate.preferredRole}).`;

  return {
    score: finalScore,
    explanation,
    complementarySkills: complementarySkills.slice(0, 5),
    sharedInterests: sharedInterests.slice(0, 4),
    sharedTopics: sharedTopics.slice(0, 4),
  };
}

async function callTeamMatchingLlm(myProfile, event, candidateSummaries) {
  const env = getEnv();
  if (!customTeamLlmClient && (!env.llmEnabled || !env.llmApiKey)) {
    return null;
  }

  const structuredPrompt = {
    event: {
      title: event.title,
      category: event.category,
      minTeamSize: event.minTeamSize,
      maxTeamSize: event.maxTeamSize,
    },
    requesterProfile: {
      department: myProfile.department,
      academicYear: myProfile.academicYear,
      skills: myProfile.skills,
      interests: myProfile.interests,
      preferredTopics: myProfile.preferredTopics,
      preferredRole: myProfile.preferredRole,
      availability: myProfile.availability,
    },
    candidates: candidateSummaries.map((c) => ({
      userId: c.userId,
      department: c.department,
      academicYear: c.academicYear,
      skills: c.skills,
      interests: c.interests,
      preferredTopics: c.preferredTopics,
      preferredRole: c.preferredRole,
      availability: c.availability,
    })),
    instructions:
      'Rank compatible teammates for this event. ONLY return exact userId values from candidates. Return strict JSON: {"matches":[{"userId":"...","score":0-100,"explanation":"1 clear sentence explaining complementary fit"}]}.',
  };

  if (customTeamLlmClient) {
    return customTeamLlmClient(structuredPrompt);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(env.llmApiUrl, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.llmApiKey}`,
      },
      body: JSON.stringify({
        model: env.llmModel,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You match student teammates safely. Never invent userIds or expose personal information. Output strict JSON.',
          },
          { role: 'user', content: JSON.stringify(structuredPrompt) },
        ],
      }),
    });

    if (!response.ok) return null;
    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) return null;
    const cleaned = String(content)
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    return JSON.parse(cleaned);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getTeammateSuggestions(studentUser, eventIdParam) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  assertEventSupportsTeams(event);

  const myProfileDoc = await TeamProfile.findOne({ userId: studentUser._id });
  const myProfile = myProfileDoc || {
    userId: studentUser._id,
    optedIn: false,
    displayName: studentUser.name,
    department: studentUser.department || '',
    academicYear: studentUser.year || '',
    skills: studentUser.skills || [],
    interests: studentUser.interests || [],
    preferredTopics: [],
    preferredRole: 'Developer',
    availability: 'Flexible',
    preferredTeamSize: Number(event.maxTeamSize) || 4,
  };

  // Find users already in active forming/registered teams or already registered on this event
  const [eventTeams, eventRegs, optedInProfiles] = await Promise.all([
    TeamFormation.find({
      eventId: event._id,
      status: { $in: ['forming', 'registered'] },
    }).select('memberIds'),
    Registration.find({
      eventId: event._id,
      status: { $in: ['pending', 'approved'] },
    }).select('submittedBy submittedByEmail teamLeader members participant'),
    TeamProfile.find({
      optedIn: true,
      userId: { $ne: studentUser._id },
    }),
  ]);

  const busyUserIds = new Set();
  if (!event.allowMultipleTeams) {
    for (const t of eventTeams) {
      for (const mId of t.memberIds || []) {
        busyUserIds.add(mId.toString());
      }
    }
    const busyEmails = new Set();
    for (const r of eventRegs) {
      if (r.submittedBy) busyUserIds.add(r.submittedBy.toString());
      const parts =
        r.registrationType === 'team'
          ? [r.teamLeader, ...(r.members || [])]
          : [r.participant];
      for (const p of parts) {
        if (p?.email) busyEmails.add(String(p.email).toLowerCase());
      }
    }
    if (busyEmails.size > 0) {
      const busyUsers = await User.find({
        email: { $in: Array.from(busyEmails) },
      }).select('_id');
      for (const u of busyUsers) busyUserIds.add(u._id.toString());
    }
  }

  const eligibleCandidates = optedInProfiles.filter(
    (p) => !busyUserIds.has(p.userId.toString())
  );

  const scored = eligibleCandidates.map((cand) => {
    const publicProfile = sanitizeTeammatePublic(cand);
    const matchInfo = computeCompatibility(myProfile, cand, event);
    return {
      ...publicProfile,
      ...matchInfo,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  let engine = 'rule_based';
  if (scored.length > 0) {
    const llmResult = await callTeamMatchingLlm(
      myProfile,
      event,
      scored.slice(0, 10)
    );
    if (llmResult && Array.isArray(llmResult.matches)) {
      const byId = new Map(scored.map((c) => [c.userId, c]));
      const llmRanked = [];
      const seen = new Set();
      for (const m of llmResult.matches) {
        const uid = String(m?.userId || '').trim();
        const candidate = byId.get(uid);
        if (!candidate || seen.has(uid)) continue;
        seen.add(uid);
        llmRanked.push({
          ...candidate,
          score: Number.isFinite(Number(m.score))
            ? Math.min(99, Math.max(20, Number(m.score)))
            : candidate.score,
          explanation: String(m.explanation || '').trim() || candidate.explanation,
        });
      }
      if (llmRanked.length > 0) {
        engine = 'llm';
        for (const item of scored) {
          if (!seen.has(item.userId)) {
            llmRanked.push(item);
          }
        }
        return {
          engine,
          event,
          myProfileOptedIn: Boolean(myProfileDoc?.optedIn),
          suggestions: llmRanked.slice(0, 12),
        };
      }
    }
  }

  return {
    engine,
    event,
    myProfileOptedIn: Boolean(myProfileDoc?.optedIn),
    suggestions: scored.slice(0, 12),
  };
}

// ---------- 3. Team Formation, Invitations & Registration Integration ----------

export async function createFormingTeam(studentUser, body = {}) {
  const event = await findEventByIdOrLegacy(body.eventId);
  assertEventSupportsTeams(event);

  const teamName = String(body.teamName || '').trim();
  if (teamName.length < 2) {
    throw new ApiError(400, 'Team name must be at least 2 characters.');
  }

  if (!event.allowMultipleTeams) {
    const existingTeam = await TeamFormation.findOne({
      eventId: event._id,
      status: { $in: ['forming', 'registered'] },
      memberIds: studentUser._id,
    });
    if (existingTeam) {
      throw new ApiError(
        409,
        `You are already part of team "${existingTeam.teamName}" for "${event.title}".`
      );
    }

    const alreadyReg = await hasActiveEventRegistration(
      studentUser._id,
      studentUser.email,
      event._id
    );
    if (alreadyReg) {
      throw new ApiError(
        409,
        `You already have an active registration for "${event.title}".`
      );
    }
  }

  const teamCode = await generateUniqueTeamCode();
  const team = await TeamFormation.create({
    teamCode,
    eventId: event._id,
    teamName,
    topic: String(body.topic || '').trim(),
    description: String(body.description || '').trim(),
    leaderId: studentUser._id,
    memberIds: [studentUser._id],
    status: 'forming',
  });

  return team;
}

export async function sendTeamInvitation(studentUser, body = {}) {
  const team = await TeamFormation.findById(body.teamId);
  if (!team) {
    throw new ApiError(404, 'Team not found.');
  }

  if (team.leaderId.toString() !== studentUser._id.toString()) {
    throw new ApiError(
      403,
      'Only the team leader can send team invitations.'
    );
  }

  if (team.status !== 'forming') {
    throw new ApiError(
      400,
      'Cannot send invitations after team registration has been finalized or disbanded.'
    );
  }

  const event = await Event.findById(team.eventId);
  assertEventSupportsTeams(event);

  const maxSize = Math.max(2, Number(event.maxTeamSize) || 4);
  if (team.memberIds.length >= maxSize) {
    throw new ApiError(
      409,
      `Team "${team.teamName}" has already reached the maximum team size (${maxSize}).`
    );
  }

  const recipientId = String(body.recipientUserId || '').trim();
  if (!recipientId || recipientId === studentUser._id.toString()) {
    throw new ApiError(400, 'Please select a valid teammate to invite.');
  }

  if (team.memberIds.some((id) => id.toString() === recipientId)) {
    throw new ApiError(409, 'This student is already a member of your team.');
  }

  // Enforce strict opt-in privacy consent
  const recipientProfile = await TeamProfile.findOne({
    userId: recipientId,
    optedIn: true,
  });
  if (!recipientProfile) {
    throw new ApiError(
      403,
      'This student has not opted into teammate matching and cannot be invited.'
    );
  }

  const recipientUser = await User.findById(recipientId);
  if (!recipientUser) {
    throw new ApiError(404, 'Recipient student account not found.');
  }

  if (!event.allowMultipleTeams) {
    const conflictingTeam = await TeamFormation.findOne({
      eventId: event._id,
      status: { $in: ['forming', 'registered'] },
      memberIds: recipientUser._id,
    });
    if (conflictingTeam) {
      throw new ApiError(
        409,
        `${recipientProfile.displayName} is already part of another team for "${event.title}".`
      );
    }

    const alreadyReg = await hasActiveEventRegistration(
      recipientUser._id,
      recipientUser.email,
      event._id
    );
    if (alreadyReg) {
      throw new ApiError(
        409,
        `${recipientProfile.displayName} is already registered for "${event.title}".`
      );
    }
  }

  const existingPending = await TeamInvitation.findOne({
    teamId: team._id,
    recipientId: recipientUser._id,
    status: 'pending',
  });
  if (existingPending) {
    throw new ApiError(
      409,
      'A pending invitation has already been sent to this student for this team.'
    );
  }

  const invitation = await TeamInvitation.create({
    eventId: event._id,
    teamId: team._id,
    senderId: studentUser._id,
    recipientId: recipientUser._id,
    message: String(body.message || '').trim().slice(0, 300),
    status: 'pending',
  });

  await createAndDispatchNotification({
    userId: recipientUser._id,
    type: 'team',
    category: 'team',
    title: `Team Invitation from ${studentUser.name}`,
    message: `${studentUser.name} invited you to join team "${team.teamName}" for "${event.title}". Review and accept or decline in Find My Team.`,
    actionUrl: '/student/find-team',
    actionLabel: 'Review Invitation',
    relatedEventId: event._id,
    isCritical: false,
    eventDoc: event,
  });

  return invitation;
}

export async function respondToTeamInvitation(
  invitationId,
  studentUser,
  decision
) {
  const normalized = String(decision || '').trim().toLowerCase();
  if (!['accept', 'reject'].includes(normalized)) {
    throw new ApiError(400, 'Decision must be "accept" or "reject".');
  }

  const invitation = await TeamInvitation.findById(invitationId);
  if (!invitation) {
    throw new ApiError(404, 'Team invitation not found.');
  }

  if (invitation.recipientId.toString() !== studentUser._id.toString()) {
    throw new ApiError(
      403,
      'You can only respond to invitations addressed to you.'
    );
  }

  if (invitation.status !== 'pending') {
    throw new ApiError(
      400,
      `This invitation has already been ${invitation.status}.`
    );
  }

  const [team, event] = await Promise.all([
    TeamFormation.findById(invitation.teamId),
    Event.findById(invitation.eventId),
  ]);

  if (!team || team.status !== 'forming') {
    invitation.status = 'cancelled';
    invitation.respondedAt = new Date();
    await invitation.save();
    throw new ApiError(
      400,
      'This team is no longer forming or has already finalized its registration.'
    );
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  if (
    !event ||
    ['Cancelled', 'Completed', 'Past', 'Closed'].includes(event.status) ||
    (event.registrationDeadline && todayIso > event.registrationDeadline) ||
    (event.date && todayIso > event.date)
  ) {
    invitation.status = 'cancelled';
    invitation.respondedAt = new Date();
    await invitation.save();
    throw new ApiError(
      400,
      `Cannot accept invitation: the team deadline for "${event?.title || 'this event'}" has passed or the event is closed.`
    );
  }

  if (normalized === 'reject') {
    invitation.status = 'rejected';
    invitation.respondedAt = new Date();
    await invitation.save();

    await createAndDispatchNotification({
      userId: team.leaderId,
      type: 'team',
      category: 'team',
      title: `Invitation Declined (${team.teamName})`,
      message: `${studentUser.name} declined your invitation to join "${team.teamName}" for "${event?.title || 'Event'}".`,
      actionUrl: '/student/find-team',
      actionLabel: 'Find Teammates',
      relatedEventId: team.eventId,
      isCritical: false,
      eventDoc: event,
      sendEmail: false,
    });

    return { invitation, team };
  }

  // Accept path: verify non-conflicting team membership & event maxTeamSize
  if (!event.allowMultipleTeams) {
    const otherTeam = await TeamFormation.findOne({
      _id: { $ne: team._id },
      eventId: team.eventId,
      status: { $in: ['forming', 'registered'] },
      memberIds: studentUser._id,
    });
    if (otherTeam) {
      throw new ApiError(
        409,
        `You are already in team "${otherTeam.teamName}" for this event. Leave that team first before joining another.`
      );
    }

    const alreadyReg = await hasActiveEventRegistration(
      studentUser._id,
      studentUser.email,
      team.eventId
    );
    if (alreadyReg) {
      throw new ApiError(
        409,
        'You already have an active registration for this event.'
      );
    }
  }

  const maxSize = Math.max(2, Number(event?.maxTeamSize) || 4);
  if (team.memberIds.length >= maxSize) {
    throw new ApiError(
      409,
      `Team "${team.teamName}" is already full (${maxSize}/${maxSize} members).`
    );
  }

  // Atomic check-and-join respecting maxTeamSize
  const updatedTeam = await TeamFormation.findOneAndUpdate(
    {
      _id: team._id,
      status: 'forming',
      $expr: { $lt: [{ $size: '$memberIds' }, maxSize] },
    },
    {
      $addToSet: { memberIds: studentUser._id },
    },
    { new: true }
  );

  if (!updatedTeam) {
    throw new ApiError(
      409,
      `Unable to join: team "${team.teamName}" reached full size or finalized.`
    );
  }

  invitation.status = 'accepted';
  invitation.respondedAt = new Date();
  await invitation.save();

  await createAndDispatchNotification({
    userId: team.leaderId,
    type: 'team',
    category: 'team',
    title: `Teammate Joined "${team.teamName}"`,
    message: `${studentUser.name} accepted your invitation to join "${team.teamName}" (${updatedTeam.memberIds.length}/${maxSize} members).`,
    actionUrl: '/student/find-team',
    actionLabel: 'Manage Team',
    relatedEventId: team.eventId,
    isCritical: false,
    eventDoc: event,
  });

  return { invitation, team: updatedTeam };
}

export async function leaveFormingTeam(teamId, studentUser) {
  const team = await TeamFormation.findById(teamId);
  if (!team) {
    throw new ApiError(404, 'Team not found.');
  }

  if (team.status !== 'forming') {
    throw new ApiError(
      400,
      'You cannot leave a team after its event registration has been finalized.'
    );
  }

  const userIdStr = studentUser._id.toString();
  const isMember = team.memberIds.some((id) => id.toString() === userIdStr);
  if (!isMember) {
    throw new ApiError(403, 'You are not a member of this team.');
  }

  team.memberIds = team.memberIds.filter((id) => id.toString() !== userIdStr);

  if (team.memberIds.length === 0) {
    team.status = 'disbanded';
    await team.save();
    await TeamInvitation.updateMany(
      { teamId: team._id, status: 'pending' },
      { status: 'cancelled', respondedAt: new Date() }
    );
    return { team, disbanded: true };
  }

  if (team.leaderId.toString() === userIdStr) {
    team.leaderId = team.memberIds[0];
  }
  await team.save();

  await createAndDispatchNotification({
    userId: team.leaderId,
    type: 'team',
    category: 'team',
    title: `Member Left Team "${team.teamName}"`,
    message: `${studentUser.name} left forming team "${team.teamName}".`,
    actionUrl: '/student/find-team',
    actionLabel: 'View Team',
    relatedEventId: team.eventId,
    isCritical: false,
    sendEmail: false,
  });

  return { team, disbanded: false };
}

export async function finalizeTeamRegistration(teamId, studentUser) {
  const team = await TeamFormation.findById(teamId);
  if (!team) {
    throw new ApiError(404, 'Team not found.');
  }

  if (team.leaderId.toString() !== studentUser._id.toString()) {
    throw new ApiError(
      403,
      'Only the team leader can finalize official event registration.'
    );
  }

  if (team.status !== 'forming') {
    throw new ApiError(400, `Team is already "${team.status}".`);
  }

  const event = await Event.findById(team.eventId);
  assertEventSupportsTeams(event);

  const minSize = Math.max(2, Number(event.minTeamSize) || 2);
  const maxSize = Math.max(minSize, Number(event.maxTeamSize) || 4);
  const teamSize = team.memberIds.length;

  if (teamSize < minSize || teamSize > maxSize) {
    throw new ApiError(
      400,
      `Event "${event.title}" requires between ${minSize} and ${maxSize} members. Your team currently has ${teamSize}.`
    );
  }

  const openOffers = await WaitlistEntry.find({
    eventId: event._id,
    status: 'offered',
    offerExpiresAt: { $gt: new Date() },
  }).select('participantCount');
  const heldOfferSeats = openOffers.reduce(
    (sum, o) => sum + (Number(o.participantCount) || 1),
    0
  );

  // Atomic seat reservation before creating official team Registration
  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: event._id,
      status: { $nin: ['Closed', 'Cancelled', 'Completed', 'Past'] },
      $expr: {
        $lte: [{ $add: ['$registeredCount', teamSize] }, '$capacity'],
      },
    },
    { $inc: { registeredCount: teamSize } },
    { new: true }
  );

  if (!reservedEvent) {
    throw new ApiError(
      400,
      `Insufficient event capacity for team size ${teamSize}.`
    );
  }

  if (reservedEvent.registeredCount + heldOfferSeats > reservedEvent.capacity) {
    await Event.findByIdAndUpdate(event._id, {
      $inc: { registeredCount: -teamSize },
    });
    throw new ApiError(
      400,
      'Remaining seats are currently reserved for active waitlist offers.'
    );
  }

  const users = await User.find({ _id: { $in: team.memberIds } });
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const leaderUser = userMap.get(team.leaderId.toString());
  if (!leaderUser) {
    await Event.findByIdAndUpdate(event._id, {
      $inc: { registeredCount: -teamSize },
    });
    throw new ApiError(404, 'Team leader user record missing.');
  }

  const toParticipant = (u) => ({
    name: u.name,
    email: u.email,
    phone: /^[6-9]\d{9}$/.test(String(u.phone || '')) ? u.phone : '9000000000',
    usn: u.usn || 'N/A',
    department: u.department || 'General',
    academicYear: u.year || 'Other',
    college: u.college || 'Eventify Institute of Technology',
  });

  const members = team.memberIds
    .filter((id) => id.toString() !== team.leaderId.toString())
    .map((id) => userMap.get(id.toString()))
    .filter(Boolean)
    .map(toParticipant);

  const registrationCode = await generateUniqueRegCode();
  let registration;
  try {
    registration = await Registration.create({
      registrationCode,
      eventId: event._id,
      submittedBy: leaderUser._id,
      submittedByEmail: leaderUser.email,
      registrationType: 'team',
      teamName: team.teamName,
      teamDescription: team.description || team.topic || '',
      teamLeader: toParticipant(leaderUser),
      members,
      participant: null,
      participantCount: 1 + members.length,
      status: 'pending',
    });
  } catch (err) {
    await Event.findByIdAndUpdate(event._id, {
      $inc: { registeredCount: -teamSize },
    });
    throw err;
  }

  await syncEventParticipantCount(event._id);

  team.status = 'registered';
  team.registrationId = registration._id;
  team.registrationCode = registrationCode;
  await team.save();

  await TeamInvitation.updateMany(
    { teamId: team._id, status: 'pending' },
    { status: 'cancelled', respondedAt: new Date() }
  );

  for (const mId of team.memberIds) {
    await createAndDispatchNotification({
      userId: mId,
      type: 'registration',
      category: 'registration',
      title: `Team Registration Finalized (${registrationCode})`,
      message: `Team "${team.teamName}" was submitted for "${event.title}" and is pending admin approval.`,
      actionUrl: '/student/registrations',
      actionLabel: 'View Registration',
      relatedEventId: event._id,
      relatedRegistrationId: registration._id,
      isCritical: true,
      eventDoc: event,
    });
  }

  await notifyAllAdmins({
    type: 'registration',
    category: 'approval',
    title: 'New Matched Team Registration — Pending Approval',
    message: `${leaderUser.name} finalized team "${team.teamName}" (${1 + members.length} members, ${registrationCode}) for "${event.title}".`,
    actionUrl: '/admin/registrations',
    actionLabel: 'Review Registration',
    relatedEventId: event._id,
    relatedRegistrationId: registration._id,
    isCritical: true,
    eventDoc: event,
  });

  return { team, registration };
}

export async function listMyTeamsAndInvitations(studentUser) {
  const [teams, receivedInvites, sentInvites] = await Promise.all([
    TeamFormation.find({
      memberIds: studentUser._id,
      status: { $ne: 'disbanded' },
    })
      .populate('eventId', 'title date time venue category minTeamSize maxTeamSize status registrationType')
      .populate('memberIds', 'name department year')
      .sort({ updatedAt: -1 }),
    TeamInvitation.find({ recipientId: studentUser._id })
      .populate('eventId', 'title date venue minTeamSize maxTeamSize')
      .populate('teamId', 'teamName teamCode topic memberIds status')
      .populate('senderId', 'name department year')
      .sort({ createdAt: -1 }),
    TeamInvitation.find({ senderId: studentUser._id })
      .populate('eventId', 'title date')
      .populate('teamId', 'teamName teamCode')
      .populate('recipientId', 'name department year')
      .sort({ createdAt: -1 }),
  ]);

  // Ensure no private fields leak across student responses
  const safeTeams = teams.map((t) => {
    const evt = t.eventId;
    const minSize = Math.max(2, Number(evt?.minTeamSize) || 2);
    const maxSize = Math.max(minSize, Number(evt?.maxTeamSize) || 4);
    const count = t.memberIds.length;
    return {
      id: t._id.toString(),
      teamCode: t.teamCode,
      teamName: t.teamName,
      topic: t.topic,
      description: t.description,
      status: t.status,
      isLeader: t.leaderId.toString() === studentUser._id.toString(),
      leaderId: t.leaderId.toString(),
      registrationCode: t.registrationCode || '',
      event: evt
        ? {
            id: evt.id || evt._id.toString(),
            title: evt.title,
            date: evt.date,
            time: evt.time,
            venue: evt.venue,
            minTeamSize: minSize,
            maxTeamSize: maxSize,
          }
        : null,
      members: t.memberIds.map((m) => ({
        userId: m._id.toString(),
        displayName: m.name,
        department: m.department || '',
        academicYear: m.year || '',
        isLeader: m._id.toString() === t.leaderId.toString(),
      })),
      memberCount: count,
      isComplete: count >= minSize && count <= maxSize,
      minTeamSize: minSize,
      maxTeamSize: maxSize,
    };
  });

  const safeReceived = receivedInvites.map((inv) => ({
    id: inv._id.toString(),
    status: inv.status,
    message: inv.message,
    createdAt: inv.createdAt,
    respondedAt: inv.respondedAt,
    event: inv.eventId
      ? {
          id: inv.eventId.id || inv.eventId._id.toString(),
          title: inv.eventId.title,
          date: inv.eventId.date,
          venue: inv.eventId.venue,
          minTeamSize: inv.eventId.minTeamSize,
          maxTeamSize: inv.eventId.maxTeamSize,
        }
      : null,
    team: inv.teamId
      ? {
          id: inv.teamId._id.toString(),
          teamCode: inv.teamId.teamCode,
          teamName: inv.teamId.teamName,
          topic: inv.teamId.topic,
          status: inv.teamId.status,
          memberCount: inv.teamId.memberIds?.length || 1,
        }
      : null,
    sender: inv.senderId
      ? {
          userId: inv.senderId._id.toString(),
          displayName: inv.senderId.name,
          department: inv.senderId.department || '',
          academicYear: inv.senderId.year || '',
        }
      : null,
  }));

  const safeSent = sentInvites.map((inv) => ({
    id: inv._id.toString(),
    status: inv.status,
    message: inv.message,
    createdAt: inv.createdAt,
    respondedAt: inv.respondedAt,
    event: inv.eventId
      ? {
          id: inv.eventId.id || inv.eventId._id.toString(),
          title: inv.eventId.title,
        }
      : null,
    team: inv.teamId
      ? {
          id: inv.teamId._id.toString(),
          teamCode: inv.teamId.teamCode,
          teamName: inv.teamId.teamName,
        }
      : null,
    recipient: inv.recipientId
      ? {
          userId: inv.recipientId._id.toString(),
          displayName: inv.recipientId.name,
          department: inv.recipientId.department || '',
          academicYear: inv.recipientId.year || '',
        }
      : null,
  }));

  return {
    teams: safeTeams,
    receivedInvitations: safeReceived,
    sentInvitations: safeSent,
  };
}

// ---------- 4. Admin Team Overview & Incomplete Team Monitoring ----------

export async function getAdminTeamOverview(eventIdParam = '') {
  let targetEvent = null;
  if (eventIdParam && eventIdParam !== 'All') {
    targetEvent = await findEventByIdOrLegacy(eventIdParam);
    if (!targetEvent) {
      throw new ApiError(404, 'Event not found.');
    }
  }

  const regFilter = { registrationType: 'team' };
  const formingFilter = { status: 'forming' };
  if (targetEvent) {
    regFilter.eventId = targetEvent._id;
    formingFilter.eventId = targetEvent._id;
  }

  const [teamRegistrations, formingTeams] = await Promise.all([
    Registration.find(regFilter).populate('eventId').sort({ registeredAt: -1 }),
    TeamFormation.find(formingFilter)
      .populate('eventId')
      .populate('leaderId', 'name email phone usn department year')
      .populate('memberIds', 'name email phone usn department year')
      .sort({ createdAt: -1 }),
  ]);

  const registeredTeams = teamRegistrations.map((reg) => {
    const evt = reg.eventId;
    const minSize = Math.max(2, Number(evt?.minTeamSize) || 2);
    const maxSize = Math.max(minSize, Number(evt?.maxTeamSize) || 4);
    const count = reg.participantCount || 1 + (reg.members?.length || 0);
    const isSizeValid = count >= minSize && count <= maxSize;

    return {
      source: 'registration',
      id: reg.registrationCode,
      teamName: reg.teamName || 'Unnamed Team',
      status: reg.status,
      eventTitle: evt?.title || 'Event',
      eventId: evt?.id || evt?._id?.toString(),
      memberCount: count,
      minTeamSize: minSize,
      maxTeamSize: maxSize,
      isIncomplete: count < minSize,
      isSizeValid,
      leader: reg.teamLeader,
      members: reg.members || [],
      registeredAt: reg.registeredAt,
    };
  });

  const incompleteOrForming = formingTeams.map((team) => {
    const evt = team.eventId;
    const minSize = Math.max(2, Number(evt?.minTeamSize) || 2);
    const maxSize = Math.max(minSize, Number(evt?.maxTeamSize) || 4);
    const count = team.memberIds.length;
    return {
      source: 'forming',
      id: team.teamCode,
      teamMongoId: team._id.toString(),
      teamName: team.teamName,
      topic: team.topic,
      status: 'forming',
      eventTitle: evt?.title || 'Event',
      eventId: evt?.id || evt?._id?.toString(),
      memberCount: count,
      minTeamSize: minSize,
      maxTeamSize: maxSize,
      isIncomplete: count < minSize,
      isSizeValid: count >= minSize && count <= maxSize,
      leader: team.leaderId,
      members: team.memberIds
        .filter((m) => m._id.toString() !== team.leaderId?._id?.toString())
        .map((m) => m),
      createdAt: team.createdAt,
    };
  });

  return {
    summary: {
      totalRegisteredTeams: registeredTeams.length,
      totalFormingTeams: incompleteOrForming.length,
      incompleteCount:
        registeredTeams.filter((t) => t.isIncomplete).length +
        incompleteOrForming.filter((t) => t.isIncomplete).length,
    },
    registeredTeams,
    formingTeams: incompleteOrForming,
  };
}
