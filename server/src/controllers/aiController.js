import { asyncHandler } from '../middleware/errorMiddleware.js';
import { askEventifyAssistant } from '../services/aiAssistantService.js';
import { analyzeFeedbackInsights } from '../services/aiFeedbackService.js';
import {
  generatePopularityPrediction,
  getPopularityPredictionsOverview,
} from '../services/aiPopularityService.js';
import {
  confirmAndApplyScheduleSuggestion,
  generateScheduleRecommendations,
} from '../services/aiScheduleService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const postAssistantQuery = asyncHandler(async (req, res) => {
  const result = await askEventifyAssistant(req.body?.query, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Assistant response generated.',
    data: result,
  });
});

export const fetchFeedbackInsights = asyncHandler(async (req, res) => {
  const data = await analyzeFeedbackInsights(req.query, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'AI feedback analysis completed.',
    data,
  });
});

export const fetchPopularityOverview = asyncHandler(async (req, res) => {
  const data = await getPopularityPredictionsOverview(req.query?.eventId);
  return sendSuccess(res, {
    status: 200,
    message: 'Popularity predictions overview loaded.',
    data,
  });
});

export const postPredictEventPopularity = asyncHandler(async (req, res) => {
  const prediction = await generatePopularityPrediction(
    req.params.eventId,
    req.user
  );
  return sendSuccess(res, {
    status: 201,
    message: prediction.sufficientData
      ? 'Popularity prediction generated.'
      : 'Insufficient historical data for prediction.',
    data: prediction,
  });
});

export const postSuggestSchedules = asyncHandler(async (req, res) => {
  const data = await generateScheduleRecommendations(req.body, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Schedule optimization suggestions generated.',
    data,
  });
});

export const postApplyScheduleSuggestion = asyncHandler(async (req, res) => {
  const booking = await confirmAndApplyScheduleSuggestion(req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: `Venue booking ${booking.bookingCode} confirmed after availability revalidation.`,
    data: booking,
  });
});
