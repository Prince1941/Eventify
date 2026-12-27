import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Attendance } from '../models/Attendance.js';
import { Feedback } from '../models/Feedback.js';
import { findEventByIdOrLegacy } from './eventService.js';

/**
 * Only verified attendees (Attendance record with status 'present' or 'checked-in')
 * may submit attendee feedback. Supports team members submitting individually.
 */
export async function checkFeedbackEligibility(eventIdParam, studentUser) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const email = studentUser.email.toLowerCase();
  const attendance = await Attendance.findOne({
    eventId: event._id,
    participantEmail: email,
    status: { $in: ['present', 'checked-in'] },
  });

  const existingFeedback = await Feedback.findOne({
    eventId: event._id,
    $or: [{ participantEmail: email }, { userId: studentUser._id }],
  });

  return {
    event: event.toJSON(),
    eligible: Boolean(attendance) && !existingFeedback,
    attended: Boolean(attendance),
    alreadySubmitted: Boolean(existingFeedback),
    existingFeedback: existingFeedback ? existingFeedback.toJSON() : null,
  };
}

export async function submitEventFeedback(eventIdParam, studentUser, body = {}) {
  if (!studentUser || studentUser.role !== 'student') {
    throw new ApiError(403, 'Only student attendees can submit feedback.');
  }

  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const email = studentUser.email.toLowerCase();

  // Verify individual attendance record (works identically for solo or individual team members)
  const attendance = await Attendance.findOne({
    eventId: event._id,
    participantEmail: email,
    status: { $in: ['present', 'checked-in'] },
  });

  if (!attendance) {
    throw new ApiError(
      403,
      'Only verified event attendees can submit feedback. Attendance check-in is required.'
    );
  }

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ApiError(400, 'Rating must be an integer between 1 and 5.');
  }

  const duplicate = await Feedback.exists({
    eventId: event._id,
    $or: [{ participantEmail: email }, { userId: studentUser._id }],
  });
  if (duplicate) {
    throw new ApiError(
      409,
      'You have already submitted feedback for this event.'
    );
  }

  try {
    const created = await Feedback.create({
      eventId: event._id,
      userId: studentUser._id,
      registrationId: attendance.registrationId || null,
      attendanceId: attendance._id,
      participantEmail: email,
      participantName: attendance.participantName || studentUser.name,
      department: attendance.department || studentUser.department || '',
      academicYear: attendance.academicYear || studentUser.year || '',
      rating,
      comment: String(body.comment || '').trim(),
      suggestions: String(body.suggestions || '').trim(),
      status: 'visible',
    });

    await created.populate('eventId', 'title date category venue');
    return created;
  } catch (err) {
    if (err?.code === 11000) {
      throw new ApiError(409, 'You have already submitted feedback for this event.');
    }
    throw err;
  }
}

export async function getEventFeedbackSummary(eventIdParam) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const visible = await Feedback.find({
    eventId: event._id,
    status: 'visible',
  })
    .select('participantName department academicYear rating comment suggestions createdAt')
    .sort({ createdAt: -1 })
    .limit(50);

  const totalReviews = visible.length;
  const averageRating =
    totalReviews > 0
      ? Math.round(
          (visible.reduce((sum, f) => sum + f.rating, 0) / totalReviews) * 10
        ) / 10
      : 0;

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const item of visible) {
    distribution[item.rating] = (distribution[item.rating] || 0) + 1;
  }

  return {
    event: event.toJSON(),
    averageRating,
    totalReviews,
    distribution,
    reviews: visible,
  };
}

export async function listMyEligibleFeedbackEvents(studentUser) {
  const email = studentUser.email.toLowerCase();
  const [attendances, myFeedbacks] = await Promise.all([
    Attendance.find({
      participantEmail: email,
      status: { $in: ['present', 'checked-in'] },
    }).populate('eventId'),
    Feedback.find({
      $or: [{ userId: studentUser._id }, { participantEmail: email }],
    }).populate('eventId', 'title date venue category'),
  ]);

  const feedbackByEvent = new Map(
    myFeedbacks
      .filter((f) => f.eventId)
      .map((f) => [(f.eventId._id || f.eventId).toString(), f])
  );

  const items = [];
  const seenEvents = new Set();

  for (const att of attendances) {
    const evt = att.eventId;
    if (!evt) continue;
    const evtId = evt._id.toString();
    if (seenEvents.has(evtId)) continue;
    seenEvents.add(evtId);

    const existing = feedbackByEvent.get(evtId);
    items.push({
      event: evt.toJSON(),
      attendanceStatus: att.status,
      checkedInAt: att.checkedInAt,
      feedback: existing ? existing.toJSON() : null,
    });
  }

  return items;
}

export async function listAdminFeedback(filters = {}) {
  const query = {};
  if (filters.eventId && filters.eventId !== 'All') {
    const evt = await findEventByIdOrLegacy(filters.eventId);
    if (evt) query.eventId = evt._id;
  }
  if (filters.department && filters.department !== 'All') {
    query.department = filters.department;
  }
  if (filters.status && filters.status !== 'All') {
    query.status = filters.status;
  }
  if (filters.startDate || filters.endDate) {
    query.createdAt = {};
    if (filters.startDate) {
      query.createdAt.$gte = new Date(`${filters.startDate}T00:00:00.000Z`);
    }
    if (filters.endDate) {
      query.createdAt.$lte = new Date(`${filters.endDate}T23:59:59.999Z`);
    }
  }

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 20));
  const skip = (page - 1) * limit;

  const [allForSummary, paged, totalCount] = await Promise.all([
    Feedback.find(query).select('rating status eventId department'),
    Feedback.find(query)
      .populate('eventId', 'title date category venue')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Feedback.countDocuments(query),
  ]);

  const visibleSummary = allForSummary.filter((f) => f.status === 'visible');
  const averageRating =
    visibleSummary.length > 0
      ? Math.round(
          (visibleSummary.reduce((sum, f) => sum + f.rating, 0) /
            visibleSummary.length) *
            10
        ) / 10
      : 0;

  return {
    feedback: paged,
    totalCount,
    page,
    totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    summary: {
      totalCount: allForSummary.length,
      visibleCount: visibleSummary.length,
      flaggedCount: allForSummary.filter((f) => f.status === 'flagged').length,
      hiddenCount: allForSummary.filter((f) => f.status === 'hidden').length,
      averageRating,
    },
  };
}

export async function moderateFeedbackAdmin(feedbackId, body, adminUser) {
  if (!mongoose.Types.ObjectId.isValid(feedbackId)) {
    throw new ApiError(400, 'Invalid feedback ID.');
  }

  const nextStatus = String(body.status || '').trim().toLowerCase();
  if (!['visible', 'hidden', 'flagged'].includes(nextStatus)) {
    throw new ApiError(400, 'Moderation status must be visible, hidden, or flagged.');
  }

  const feedback = await Feedback.findById(feedbackId);
  if (!feedback) {
    throw new ApiError(404, 'Feedback entry not found.');
  }

  feedback.status = nextStatus;
  feedback.moderationNote = String(body.moderationNote || '').trim();
  feedback.moderatedBy = adminUser._id;
  feedback.moderatedAt = new Date();
  await feedback.save();

  await feedback.populate('eventId', 'title date category venue');
  return feedback;
}
