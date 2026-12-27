import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  getRecommendationAnalyticsAdmin,
  getStudentRecommendations,
  recordCategoryExploration,
  recordRecommendationClick,
  toggleSavedEvent,
} from '../services/recommendationService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchMyRecommendations = asyncHandler(async (req, res) => {
  const forceRefresh = req.query.refresh === 'true';
  const limit = Number(req.query.limit) || 6;
  const result = await getStudentRecommendations(req.user, {
    forceRefresh,
    limit,
  });
  return sendSuccess(res, {
    status: 200,
    message: 'Recommendations loaded.',
    data: result,
  });
});

export const toggleWishlist = asyncHandler(async (req, res) => {
  const result = await toggleSavedEvent(req.user, req.params.eventId);
  return sendSuccess(res, {
    status: 200,
    message: result.saved
      ? 'Event saved to wishlist.'
      : 'Event removed from wishlist.',
    data: result,
  });
});

export const trackExplore = asyncHandler(async (req, res) => {
  const result = await recordCategoryExploration(
    req.user,
    req.body?.category
  );
  return sendSuccess(res, {
    status: 200,
    message: 'Category exploration recorded.',
    data: result,
  });
});

export const trackClick = asyncHandler(async (req, res) => {
  const result = await recordRecommendationClick(
    req.user,
    req.params.eventId
  );
  return sendSuccess(res, {
    status: 200,
    message: 'Recommendation engagement recorded.',
    data: result,
  });
});

export const fetchRecommendationAnalytics = asyncHandler(async (_req, res) => {
  const result = await getRecommendationAnalyticsAdmin();
  return sendSuccess(res, {
    status: 200,
    message: 'Recommendation analytics loaded.',
    data: result,
  });
});
