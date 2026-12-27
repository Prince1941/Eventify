import { ApiError } from '../middleware/errorMiddleware.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { deliverNotificationEmail } from './emailService.js';

export const DEFAULT_PREFERENCES = {
  emailReminders: true,
  inAppReminders: true,
  eventUpdatesEmail: true,
  teamFinderUpdates: true,
  certificateEmails: true,
};

export const LOCKED_CRITICAL_CATEGORIES = [
  'registration',
  'approval',
  'college_submission',
  'pass',
  'security',
  'event_cancellation',
];

function normalizePreferences(prefs = {}) {
  return {
    emailReminders:
      prefs.emailReminders !== undefined ? Boolean(prefs.emailReminders) : true,
    inAppReminders:
      prefs.inAppReminders !== undefined ? Boolean(prefs.inAppReminders) : true,
    eventUpdatesEmail:
      prefs.eventUpdatesEmail !== undefined
        ? Boolean(prefs.eventUpdatesEmail)
        : true,
    teamFinderUpdates:
      prefs.teamFinderUpdates !== undefined
        ? Boolean(prefs.teamFinderUpdates)
        : true,
    certificateEmails:
      prefs.certificateEmails !== undefined
        ? Boolean(prefs.certificateEmails)
        : true,
  };
}

function shouldDeliverEmail(category, isCritical, prefs, sendEmail) {
  if (sendEmail === false) return false;
  if (isCritical) return true;
  if (category === 'reminder') return prefs.emailReminders;
  if (category === 'event_update') return prefs.eventUpdatesEmail;
  if (category === 'certificate') return prefs.certificateEmails;
  if (category === 'team') return prefs.teamFinderUpdates;
  return true;
}

export async function createAndDispatchNotification({
  userId,
  type = 'info',
  category = 'general',
  title,
  message,
  actionUrl = '',
  actionLabel = 'View Details',
  relatedEventId = null,
  relatedRegistrationId = null,
  relatedSubmissionId = null,
  metadata = null,
  eventKey = undefined,
  isCritical = false,
  eventDoc = null,
  sendEmail = true,
}) {
  if (!userId || !title || !message) return null;

  const user = await User.findById(userId).select(
    'name email role notificationPreferences'
  );
  if (!user) return null;

  const prefs = normalizePreferences(user.notificationPreferences);

  // Critical notifications (registration status, security, cancellations, passes) cannot be disabled
  if (!isCritical && category === 'reminder' && !prefs.inAppReminders) {
    return null;
  }

  if (eventKey) {
    const existing = await Notification.findOne({ userId: user._id, eventKey });
    if (existing) {
      return existing;
    }
  }

  let notification;
  try {
    notification = await Notification.create({
      userId: user._id,
      type,
      category,
      title,
      message,
      actionUrl,
      actionLabel,
      isCritical: Boolean(isCritical),
      eventKey: eventKey || undefined,
      relatedEventId,
      relatedRegistrationId,
      relatedSubmissionId,
      metadata,
      emailDelivery: { status: 'not_requested', to: user.email },
    });
  } catch (err) {
    if (err?.code === 11000 && eventKey) {
      return Notification.findOne({ userId: user._id, eventKey });
    }
    throw err;
  }

  const emailWanted = shouldDeliverEmail(category, isCritical, prefs, sendEmail);
  if (emailWanted) {
    await deliverNotificationEmail({ notification, user, eventDoc });
    notification = await Notification.findById(notification._id);
  }

  return notification;
}

export async function notifyAllAdmins(buildOptions) {
  const admins = await User.find({ role: 'admin' }).select('_id');
  const results = [];
  for (const admin of admins) {
    const opts =
      typeof buildOptions === 'function'
        ? buildOptions(admin)
        : { ...buildOptions };
    const created = await createAndDispatchNotification({
      ...opts,
      userId: admin._id,
    });
    if (created) results.push(created);
  }
  return results;
}

export async function listUserNotifications(userId, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));
  const unreadOnly = query.unreadOnly === 'true' || query.unreadOnly === true;
  const category =
    query.category && query.category !== 'All' ? String(query.category) : '';

  const filter = { userId };
  if (unreadOnly) filter.read = false;
  if (category) filter.category = category;

  const [notifications, totalCount, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId, read: false }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  return {
    notifications,
    unreadCount,
    totalCount,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
  };
}

export async function markNotificationRead(notificationId, userId) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { read: true, readAt: new Date() },
    { new: true }
  );

  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }

  return notification;
}

export async function markAllNotificationsRead(userId) {
  const result = await Notification.updateMany(
    { userId, read: false },
    { read: true, readAt: new Date() }
  );
  return { modifiedCount: result.modifiedCount || 0 };
}

export async function getUserNotificationPreferences(userId) {
  const user = await User.findById(userId).select('notificationPreferences');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  return {
    preferences: normalizePreferences(user.notificationPreferences),
    lockedCategories: LOCKED_CRITICAL_CATEGORIES,
  };
}

export async function updateUserNotificationPreferences(userId, body = {}) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const current = normalizePreferences(user.notificationPreferences);
  const updated = {
    emailReminders:
      body.emailReminders !== undefined
        ? Boolean(body.emailReminders)
        : current.emailReminders,
    inAppReminders:
      body.inAppReminders !== undefined
        ? Boolean(body.inAppReminders)
        : current.inAppReminders,
    eventUpdatesEmail:
      body.eventUpdatesEmail !== undefined
        ? Boolean(body.eventUpdatesEmail)
        : current.eventUpdatesEmail,
    teamFinderUpdates:
      body.teamFinderUpdates !== undefined
        ? Boolean(body.teamFinderUpdates)
        : current.teamFinderUpdates,
    certificateEmails:
      body.certificateEmails !== undefined
        ? Boolean(body.certificateEmails)
        : current.certificateEmails,
  };

  user.notificationPreferences = updated;
  await user.save();

  return {
    preferences: updated,
    lockedCategories: LOCKED_CRITICAL_CATEGORIES,
  };
}
