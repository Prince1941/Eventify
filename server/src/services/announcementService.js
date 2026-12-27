import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Announcement } from '../models/Announcement.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { findEventByIdOrLegacy } from './eventService.js';
import { recordAuditLog } from './auditLogService.js';
import { createAndDispatchNotification } from './notificationService.js';

function normalizeArray(input) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(',')
      : [];
  return arr.map((s) => String(s || '').trim()).filter(Boolean);
}

async function resolveTargetStudentsForAnnouncement(announcement) {
  const userFilter = { role: 'student' };

  if (
    Array.isArray(announcement.targetDepartments) &&
    announcement.targetDepartments.length > 0
  ) {
    userFilter.department = { $in: announcement.targetDepartments };
  }
  if (
    Array.isArray(announcement.targetYears) &&
    announcement.targetYears.length > 0
  ) {
    userFilter.year = { $in: announcement.targetYears };
  }

  let candidateUsers = await User.find(userFilter).select(
    '_id email department year'
  );

  if (
    announcement.eventId &&
    ['registered_only', 'approved_only'].includes(announcement.targetAudience)
  ) {
    const regStatuses =
      announcement.targetAudience === 'approved_only'
        ? ['approved']
        : ['pending', 'approved'];

    const regs = await Registration.find({
      eventId: announcement.eventId,
      status: { $in: regStatuses },
    }).select('submittedBy registrationType teamLeader members participant');

    const allowedUserIds = new Set();
    const allowedEmails = new Set();

    for (const r of regs) {
      if (r.submittedBy) allowedUserIds.add(r.submittedBy.toString());
      const parts =
        r.registrationType === 'team'
          ? [r.teamLeader, ...(r.members || [])]
          : [r.participant];
      for (const p of parts) {
        if (p?.email) allowedEmails.add(p.email.toLowerCase());
      }
    }

    candidateUsers = candidateUsers.filter(
      (u) =>
        allowedUserIds.has(u._id.toString()) ||
        allowedEmails.has(u.email.toLowerCase())
    );
  }

  return candidateUsers;
}

async function dispatchAnnouncementNotifications(announcement) {
  if (announcement.status !== 'published' || !announcement.isImportant) {
    return 0;
  }

  const eventDoc = announcement.eventId
    ? await findEventByIdOrLegacy(announcement.eventId.toString())
    : null;
  const recipients = await resolveTargetStudentsForAnnouncement(announcement);

  let sent = 0;
  for (const user of recipients) {
    // Unique index on Notification(userId, eventKey) guarantees zero duplicates
    const notif = await createAndDispatchNotification({
      userId: user._id,
      type: 'announcement',
      category: 'announcement',
      title: announcement.isPinned
        ? `Pinned Announcement: ${announcement.title}`
        : `Announcement: ${announcement.title}`,
      message: announcement.content.slice(0, 220),
      actionUrl: '/announcements',
      actionLabel: 'Read Announcement',
      relatedEventId: announcement.eventId || null,
      eventKey: `announcement:${announcement._id.toString()}`,
      isCritical: Boolean(announcement.isPinned),
      eventDoc,
      sendEmail: Boolean(announcement.isPinned),
    });
    if (notif) sent += 1;
  }

  if (!announcement.notificationsDispatchedAt) {
    announcement.notificationsDispatchedAt = new Date();
    await announcement.save();
  }
  return sent;
}

export async function createAnnouncement(body, adminUser) {
  const title = String(body.title || '').trim();
  const content = String(body.content || '').trim();
  if (title.length < 3) {
    throw new ApiError(400, 'Announcement title must be at least 3 characters.');
  }
  if (content.length < 5) {
    throw new ApiError(400, 'Announcement content must be at least 5 characters.');
  }

  let eventObjectId = null;
  if (body.eventId && body.eventId !== 'All') {
    const evt = await findEventByIdOrLegacy(body.eventId);
    if (!evt) throw new ApiError(404, 'Target event not found.');
    eventObjectId = evt._id;
  }

  const status = ['draft', 'scheduled', 'published', 'archived'].includes(
    body.status
  )
    ? body.status
    : 'published';

  let scheduledFor = body.scheduledFor ? new Date(body.scheduledFor) : null;
  if (scheduledFor && Number.isNaN(scheduledFor.getTime())) {
    throw new ApiError(400, 'Invalid scheduled date/time.');
  }
  if (status === 'scheduled' && !scheduledFor) {
    throw new ApiError(400, 'Scheduled date/time is required for scheduled announcements.');
  }

  const attachments = Array.isArray(body.attachments)
    ? body.attachments
        .filter((a) => a && a.url)
        .map((a) => ({
          name: String(a.name || 'Attachment').trim(),
          url: String(a.url).trim(),
          type: String(a.type || 'link').trim(),
        }))
    : [];

  const announcement = await Announcement.create({
    title,
    content,
    eventId: eventObjectId,
    targetAudience: ['all_students', 'registered_only', 'approved_only'].includes(
      body.targetAudience
    )
      ? body.targetAudience
      : 'all_students',
    targetDepartments: normalizeArray(body.targetDepartments),
    targetYears: normalizeArray(body.targetYears),
    imageUrl: String(body.imageUrl || '').trim(),
    attachments,
    status,
    scheduledFor,
    publishedAt: status === 'published' ? new Date() : null,
    isPinned: Boolean(body.isPinned),
    isImportant: body.isImportant !== undefined ? Boolean(body.isImportant) : true,
    createdBy: adminUser._id,
  });

  if (status === 'published') {
    await dispatchAnnouncementNotifications(announcement);
    await recordAuditLog({
      actor: adminUser,
      actionType: 'ANNOUNCEMENT_PUBLISHED',
      targetType: 'announcement',
      targetId: announcement._id.toString(),
      outcome: 'success',
      after: { title: announcement.title, targetAudience: announcement.targetAudience },
    });
  }

  await announcement.populate('eventId', 'title date venue category');
  return announcement;
}

export async function updateAnnouncement(idParam, body) {
  if (!mongoose.Types.ObjectId.isValid(idParam)) {
    throw new ApiError(400, 'Invalid announcement ID.');
  }
  const existing = await Announcement.findById(idParam);
  if (!existing) {
    throw new ApiError(404, 'Announcement not found.');
  }

  const wasPublished = existing.status === 'published';

  if (body.title !== undefined) {
    const clean = String(body.title).trim();
    if (clean.length < 3) throw new ApiError(400, 'Title is too short.');
    existing.title = clean;
  }
  if (body.content !== undefined) {
    const clean = String(body.content).trim();
    if (clean.length < 5) throw new ApiError(400, 'Content is too short.');
    existing.content = clean;
  }
  if (body.eventId !== undefined) {
    if (!body.eventId || body.eventId === 'All') {
      existing.eventId = null;
    } else {
      const evt = await findEventByIdOrLegacy(body.eventId);
      if (!evt) throw new ApiError(404, 'Target event not found.');
      existing.eventId = evt._id;
    }
  }
  if (
    body.targetAudience !== undefined &&
    ['all_students', 'registered_only', 'approved_only'].includes(
      body.targetAudience
    )
  ) {
    existing.targetAudience = body.targetAudience;
  }
  if (body.targetDepartments !== undefined) {
    existing.targetDepartments = normalizeArray(body.targetDepartments);
  }
  if (body.targetYears !== undefined) {
    existing.targetYears = normalizeArray(body.targetYears);
  }
  if (body.imageUrl !== undefined) {
    existing.imageUrl = String(body.imageUrl || '').trim();
  }
  if (body.attachments !== undefined && Array.isArray(body.attachments)) {
    existing.attachments = body.attachments
      .filter((a) => a && a.url)
      .map((a) => ({
        name: String(a.name || 'Attachment').trim(),
        url: String(a.url).trim(),
        type: String(a.type || 'link').trim(),
      }));
  }
  if (body.isPinned !== undefined) {
    existing.isPinned = Boolean(body.isPinned);
  }
  if (body.isImportant !== undefined) {
    existing.isImportant = Boolean(body.isImportant);
  }
  if (
    body.status !== undefined &&
    ['draft', 'scheduled', 'published', 'archived'].includes(body.status)
  ) {
    existing.status = body.status;
    if (body.status === 'published' && !existing.publishedAt) {
      existing.publishedAt = new Date();
    }
  }
  if (body.scheduledFor !== undefined) {
    existing.scheduledFor = body.scheduledFor
      ? new Date(body.scheduledFor)
      : null;
  }

  await existing.save();

  if (!wasPublished && existing.status === 'published') {
    await dispatchAnnouncementNotifications(existing);
  }

  await existing.populate('eventId', 'title date venue category');
  return existing;
}

export async function listAnnouncements(user, filters = {}) {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(filters.limit) || 20));
  const skip = (page - 1) * limit;

  const isAdmin = user?.role === 'admin';
  const query = {};

  if (!isAdmin) {
    query.status = 'published';
  } else if (filters.status && filters.status !== 'All') {
    query.status = filters.status;
  }

  if (filters.eventId && filters.eventId !== 'All') {
    const evt = await findEventByIdOrLegacy(filters.eventId);
    if (evt) query.eventId = evt._id;
  }

  const allMatching = await Announcement.find(query)
    .populate('eventId', 'title date time venue category')
    .sort({ isPinned: -1, publishedAt: -1, createdAt: -1 });

  let filtered = allMatching;

  // Enforce student targeting filters when role === 'student'
  if (!isAdmin && user) {
    const email = user.email.toLowerCase();
    const myRegs = await Registration.find({
      status: { $in: ['pending', 'approved'] },
      $or: [
        { submittedBy: user._id },
        { submittedByEmail: email },
        { 'participant.email': email },
        { 'teamLeader.email': email },
        { 'members.email': email },
      ],
    }).select('eventId status');

    const regStatusByEvent = new Map(
      myRegs.map((r) => [r.eventId.toString(), r.status])
    );

    filtered = allMatching.filter((a) => {
      if (
        Array.isArray(a.targetDepartments) &&
        a.targetDepartments.length > 0 &&
        !a.targetDepartments.includes(user.department)
      ) {
        return false;
      }
      if (
        Array.isArray(a.targetYears) &&
        a.targetYears.length > 0 &&
        !a.targetYears.includes(user.year)
      ) {
        return false;
      }
      if (a.eventId && a.targetAudience !== 'all_students') {
        const evtId = (a.eventId._id || a.eventId).toString();
        const st = regStatusByEvent.get(evtId);
        if (!st) return false;
        if (a.targetAudience === 'approved_only' && st !== 'approved') {
          return false;
        }
      }
      return true;
    });
  }

  const totalCount = filtered.length;
  const totalUnreadCount = filtered.filter(
    (a) =>
      !(
        user &&
        (a.readBy || []).some((r) => r.userId.toString() === user._id.toString())
      )
  ).length;
  const pageItems = filtered.slice(skip, skip + limit).map((a) => {
    const json = a.toJSON();
    const isRead = Boolean(
      user &&
        (a.readBy || []).some((r) => r.userId.toString() === user._id.toString())
    );
    return {
      ...json,
      isRead,
      readCount: (a.readBy || []).length,
    };
  });

  return {
    announcements: pageItems,
    totalCount,
    unreadCount: totalUnreadCount,
    page,
    totalPages: Math.max(1, Math.ceil(totalCount / limit)),
  };
}

export async function markAnnouncementAsRead(idParam, user) {
  if (!mongoose.Types.ObjectId.isValid(idParam)) {
    throw new ApiError(400, 'Invalid announcement ID.');
  }
  const announcement = await Announcement.findById(idParam);
  if (!announcement) {
    throw new ApiError(404, 'Announcement not found.');
  }

  const alreadyRead = (announcement.readBy || []).some(
    (r) => r.userId.toString() === user._id.toString()
  );

  if (!alreadyRead) {
    await Announcement.updateOne(
      { _id: announcement._id, 'readBy.userId': { $ne: user._id } },
      { $push: { readBy: { userId: user._id, readAt: new Date() } } }
    );
  }

  return { id: announcement._id.toString(), isRead: true };
}

export async function publishDueScheduledAnnouncements(now = new Date()) {
  const due = await Announcement.find({
    status: 'scheduled',
    scheduledFor: { $lte: now },
  });

  let publishedCount = 0;
  for (const item of due) {
    const updated = await Announcement.findOneAndUpdate(
      { _id: item._id, status: 'scheduled' },
      { $set: { status: 'published', publishedAt: now } },
      { new: true }
    );
    if (!updated) continue;
    await dispatchAnnouncementNotifications(updated);
    publishedCount += 1;
  }

  return { publishedCount };
}
