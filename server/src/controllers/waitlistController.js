import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  acceptWaitlistOffer,
  declineOrCancelWaitlist,
  joinEventWaitlist,
  listEventWaitlistAdmin,
  listMyWaitlist,
  processWaitlistForEvent,
} from '../services/waitlistService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchMyWaitlist = asyncHandler(async (req, res) => {
  const list = await listMyWaitlist(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Waitlist entries loaded.',
    data: list,
  });
});

export const joinWaitlist = asyncHandler(async (req, res) => {
  const entry = await joinEventWaitlist(req.params.eventId, req.user, req.body);
  return sendSuccess(res, {
    status: 201,
    message: `Joined waitlist at queue position #${entry.position || 1}.`,
    data: entry,
  });
});

export const acceptOffer = asyncHandler(async (req, res) => {
  const result = await acceptWaitlistOffer(req.params.entryId, req.user);
  return sendSuccess(res, {
    status: 201,
    message: `Waitlist offer accepted! Registration ${result.registration.registrationCode} created.`,
    data: result,
  });
});

export const cancelWaitlistEntry = asyncHandler(async (req, res) => {
  const entry = await declineOrCancelWaitlist(req.params.entryId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: `Waitlist entry ${entry.status}.`,
    data: entry,
  });
});

export const fetchAdminWaitlist = asyncHandler(async (req, res) => {
  const data = await listEventWaitlistAdmin(req.query.eventId, req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Waitlist queue loaded.',
    data,
  });
});

export const triggerWaitlistProcessing = asyncHandler(async (req, res) => {
  const result = await processWaitlistForEvent(req.params.eventId);
  return sendSuccess(res, {
    status: 200,
    message: `Processed waitlist: ${result.offeredCount} offer(s) sent, ${result.expiredCount} expired.`,
    data: result,
  });
});
