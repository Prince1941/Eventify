import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  awardSpecialPointsAdmin,
  createBadgeAdmin,
  getLeaderboard,
  getMyBadgesOverview,
  getMyPointsAndPrivacy,
  listAllBadgesAdmin,
  manuallyAwardBadgeAdmin,
  updateBadgeAdmin,
  updateGamificationConfig,
  updateMyLeaderboardPrivacy,
} from '../services/gamificationService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchLeaderboard = asyncHandler(async (req, res) => {
  const data = await getLeaderboard(req.query, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Leaderboard loaded.',
    data,
  });
});

export const fetchMyPoints = asyncHandler(async (req, res) => {
  const data = await getMyPointsAndPrivacy(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Points history loaded.',
    data,
  });
});

export const saveLeaderboardPrivacy = asyncHandler(async (req, res) => {
  const privacy = await updateMyLeaderboardPrivacy(req.user, req.body);
  return sendSuccess(res, {
    status: 200,
    message: 'Leaderboard privacy settings updated.',
    data: privacy,
  });
});

export const saveGamificationConfig = asyncHandler(async (req, res) => {
  const config = await updateGamificationConfig(req.body);
  return sendSuccess(res, {
    status: 200,
    message: 'Engagement point configuration updated.',
    data: config,
  });
});

export const awardSpecialPoints = asyncHandler(async (req, res) => {
  const tx = await awardSpecialPointsAdmin(req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: `Awarded ${tx.points} points.`,
    data: tx,
  });
});

export const fetchMyBadges = asyncHandler(async (req, res) => {
  const data = await getMyBadgesOverview(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Badges overview loaded.',
    data,
  });
});

export const fetchAdminBadges = asyncHandler(async (req, res) => {
  const badges = await listAllBadgesAdmin();
  return sendSuccess(res, {
    status: 200,
    message: 'Admin badges loaded.',
    data: badges,
  });
});

export const createBadge = asyncHandler(async (req, res) => {
  const badge = await createBadgeAdmin(req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: `Badge "${badge.name}" created.`,
    data: badge,
  });
});

export const updateBadge = asyncHandler(async (req, res) => {
  const badge = await updateBadgeAdmin(req.params.badgeId, req.body);
  return sendSuccess(res, {
    status: 200,
    message: `Badge "${badge.name}" updated.`,
    data: badge,
  });
});

export const awardBadgeManually = asyncHandler(async (req, res) => {
  const awarded = await manuallyAwardBadgeAdmin(
    req.params.badgeId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 201,
    message: 'Badge manually awarded.',
    data: awarded,
  });
});
