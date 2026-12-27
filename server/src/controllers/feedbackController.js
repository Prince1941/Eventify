import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  checkFeedbackEligibility,
  getEventFeedbackSummary,
  listAdminFeedback,
  listMyEligibleFeedbackEvents,
  moderateFeedbackAdmin,
  submitEventFeedback,
} from '../services/feedbackService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchFeedbackEligibility = asyncHandler(async (req, res) => {
  const data = await checkFeedbackEligibility(req.params.eventId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Feedback eligibility checked.',
    data,
  });
});

export const postEventFeedback = asyncHandler(async (req, res) => {
  const feedback = await submitEventFeedback(
    req.params.eventId,
    req.user,
    req.body
  );
  return sendSuccess(res, {
    status: 201,
    message: 'Thank you! Your feedback has been recorded.',
    data: feedback,
  });
});

export const fetchEventFeedbackSummary = asyncHandler(async (req, res) => {
  const data = await getEventFeedbackSummary(req.params.eventId);
  return sendSuccess(res, {
    status: 200,
    message: 'Event ratings loaded.',
    data,
  });
});

export const fetchMyFeedbackEvents = asyncHandler(async (req, res) => {
  const items = await listMyEligibleFeedbackEvents(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Attended events for feedback loaded.',
    data: items,
  });
});

export const fetchAdminFeedback = asyncHandler(async (req, res) => {
  const data = await listAdminFeedback(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Feedback moderation dataset loaded.',
    data,
  });
});

export const moderateFeedback = asyncHandler(async (req, res) => {
  const updated = await moderateFeedbackAdmin(
    req.params.feedbackId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: `Feedback status updated to "${updated.status}".`,
    data: updated,
  });
});
