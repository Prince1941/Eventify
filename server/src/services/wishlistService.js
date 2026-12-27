import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { RecommendationMetric } from '../models/RecommendationMetric.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { WishlistItem } from '../models/WishlistItem.js';
import { findEventByIdOrLegacy } from './eventService.js';
import { createAndDispatchNotification } from './notificationService.js';

export async function addToWishlist(studentUser, eventIdParam, body = {}) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const existing = await WishlistItem.findOne({
    userId: studentUser._id,
    eventId: event._id,
  });

  if (existing) {
    throw new ApiError(409, 'This event is already in your wishlist.');
  }

  const notifyBeforeDeadlineHours = Math.max(
    1,
    Math.min(168, Number(body.notifyBeforeDeadlineHours ?? 24))
  );
  const deadlineReminderEnabled =
    body.deadlineReminderEnabled !== undefined
      ? Boolean(body.deadlineReminderEnabled)
      : true;

  let item;
  try {
    item = await WishlistItem.create({
      userId: studentUser._id,
      eventId: event._id,
      deadlineReminderEnabled,
      notifyBeforeDeadlineHours,
    });
  } catch (err) {
    if (err?.code === 11000) {
      throw new ApiError(409, 'This event is already in your wishlist.');
    }
    throw err;
  }

  await User.findByIdAndUpdate(studentUser._id, {
    $addToSet: { savedEventIds: event._id },
  });
  await RecommendationMetric.findOneAndUpdate(
    { category: event.category || 'Technical' },
    { $inc: { wishlistSaves: 1 } },
    { upsert: true }
  );

  await item.populate('eventId');
  return item;
}

export async function removeFromWishlist(studentUser, eventIdParam) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  await WishlistItem.findOneAndDelete({
    userId: studentUser._id,
    eventId: event._id,
  });

  await User.findByIdAndUpdate(studentUser._id, {
    $pull: { savedEventIds: event._id },
  });

  return { removed: true, eventId: event.id || event._id.toString() };
}

export async function updateWishlistPreferences(studentUser, eventIdParam, body = {}) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const updates = {};
  if (body.deadlineReminderEnabled !== undefined) {
    updates.deadlineReminderEnabled = Boolean(body.deadlineReminderEnabled);
  }
  if (body.notifyBeforeDeadlineHours !== undefined) {
    updates.notifyBeforeDeadlineHours = Math.max(
      1,
      Math.min(168, Number(body.notifyBeforeDeadlineHours))
    );
  }

  const updated = await WishlistItem.findOneAndUpdate(
    { userId: studentUser._id, eventId: event._id },
    { $set: updates },
    { new: true }
  ).populate('eventId');

  if (!updated) {
    throw new ApiError(404, 'Wishlist entry not found.');
  }
  return updated;
}

export async function listStudentWishlist(studentUser) {
  // Backfill any legacy User.savedEventIds into WishlistItem cleanly (upsert)
  const userDoc = await User.findById(studentUser._id).select('savedEventIds email');
  if (userDoc?.savedEventIds?.length) {
    for (const evtId of userDoc.savedEventIds) {
      if (!mongoose.Types.ObjectId.isValid(evtId)) continue;
      await WishlistItem.updateOne(
        { userId: studentUser._id, eventId: evtId },
        { $setOnInsert: { userId: studentUser._id, eventId: evtId } },
        { upsert: true }
      );
    }
  }

  const [items, myRegs] = await Promise.all([
    WishlistItem.find({ userId: studentUser._id })
      .populate('eventId')
      .sort({ createdAt: -1 }),
    Registration.find({
      status: { $in: ['pending', 'approved'] },
      $or: [
        { submittedBy: studentUser._id },
        { submittedByEmail: studentUser.email.toLowerCase() },
      ],
    }).select('eventId status registrationCode'),
  ]);

  const regByEvent = new Map(
    myRegs.map((r) => [r.eventId.toString(), r])
  );

  const today = new Date().toISOString().slice(0, 10);

  return items
    .filter((i) => Boolean(i.eventId))
    .map((item) => {
      const evt = item.eventId;
      const evtId = evt._id.toString();
      const reg = regByEvent.get(evtId);
      const remainingSeats = Math.max(
        0,
        Number(evt.capacity || 0) - Number(evt.registeredCount || 0)
      );
      const deadlinePassed = Boolean(
        evt.registrationDeadline && today > evt.registrationDeadline
      );

      return {
        ...item.toJSON(),
        remainingSeats,
        deadlinePassed,
        registrationStatus: reg?.status || null,
        registrationCode: reg?.registrationCode || null,
      };
    });
}

export async function processWishlistDeadlineReminders(now = new Date()) {
  const items = await WishlistItem.find({
    deadlineReminderEnabled: true,
  }).populate('eventId');

  let sentCount = 0;

  for (const item of items) {
    const evt = item.eventId;
    if (
      !evt ||
      !evt.registrationDeadline ||
      ['Closed', 'Cancelled', 'Completed', 'Past'].includes(evt.status)
    ) {
      continue;
    }

    // Registration closes at end of registrationDeadline day in local UTC approximation
    const deadlineEnd = new Date(`${evt.registrationDeadline}T23:59:59.000Z`);
    if (Number.isNaN(deadlineEnd.getTime())) continue;

    const hoursRemaining = (deadlineEnd.getTime() - now.getTime()) / 3600_000;
    const windowHours = Number(item.notifyBeforeDeadlineHours) || 24;

    if (hoursRemaining <= 0 || hoursRemaining > windowHours) continue;
    if (item.lastReminderSentForDeadline === evt.registrationDeadline) continue;

    // Skip if student is already registered
    const alreadyReg = await Registration.exists({
      eventId: evt._id,
      userId: undefined,
      submittedBy: item.userId,
      status: { $in: ['pending', 'approved'] },
    });
    if (alreadyReg) continue;

    const notif = await createAndDispatchNotification({
      userId: item.userId,
      type: 'reminder',
      category: 'wishlist',
      title: `Wishlist Deadline Approaching: ${evt.title}`,
      message: `Registration for your saved event "${evt.title}" closes on ${evt.registrationDeadline}. Reserve your spot before capacity fills up!`,
      actionUrl: `/events/${evt.id || evt._id.toString()}`,
      actionLabel: 'Register Now',
      relatedEventId: evt._id,
      eventKey: `wishlist_deadline:${item._id.toString()}:${evt.registrationDeadline}`,
      isCritical: false,
      eventDoc: evt,
    });

    if (notif) {
      item.lastReminderSentForDeadline = evt.registrationDeadline;
      await item.save();
      sentCount += 1;
    }
  }

  return { sentCount };
}
