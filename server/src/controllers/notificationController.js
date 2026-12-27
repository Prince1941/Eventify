import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  getUserNotificationPreferences,
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateUserNotificationPreferences,
} from '../services/notificationService.js';
import { processEventReminders } from '../services/reminderService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getMyNotifications = asyncHandler(async (req, res) => {
  const result = await listUserNotifications(req.user._id, req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Notifications fetched.',
    data: result,
  });
});

export const markOneRead = asyncHandler(async (req, res) => {
  const notification = await markNotificationRead(req.params.id, req.user._id);
  return sendSuccess(res, {
    status: 200,
    message: 'Notification marked as read.',
    data: notification,
  });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await markAllNotificationsRead(req.user._id);
  return sendSuccess(res, {
    status: 200,
    message: 'All notifications marked as read.',
    data: result,
  });
});

export const getPreferences = asyncHandler(async (req, res) => {
  const result = await getUserNotificationPreferences(req.user._id);
  return sendSuccess(res, {
    status: 200,
    message: 'Notification preferences loaded.',
    data: result,
  });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const result = await updateUserNotificationPreferences(
    req.user._id,
    req.body
  );
  return sendSuccess(res, {
    status: 200,
    message: 'Notification preferences saved.',
    data: result,
  });
});

export const triggerRemindersRun = asyncHandler(async (_req, res) => {
  const result = await processEventReminders(new Date());
  return sendSuccess(res, {
    status: 200,
    message: `Reminder sweep completed (${result.remindersDispatched} dispatched).`,
    data: result,
  });
});
