import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  createAnnouncement,
  listAnnouncements,
  markAnnouncementAsRead,
  updateAnnouncement,
} from '../services/announcementService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchAnnouncements = asyncHandler(async (req, res) => {
  const data = await listAnnouncements(req.user, req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Announcements loaded.',
    data,
  });
});

export const addAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await createAnnouncement(req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: 'Announcement saved.',
    data: announcement,
  });
});

export const editAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await updateAnnouncement(req.params.id, req.body);
  return sendSuccess(res, {
    status: 200,
    message: 'Announcement updated.',
    data: announcement,
  });
});

export const markAnnouncementRead = asyncHandler(async (req, res) => {
  const data = await markAnnouncementAsRead(req.params.id, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Announcement marked as read.',
    data,
  });
});
