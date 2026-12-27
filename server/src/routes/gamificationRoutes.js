import { Router } from 'express';
import {
  awardBadgeManually,
  awardSpecialPoints,
  createBadge,
  fetchAdminBadges,
  fetchLeaderboard,
  fetchMyBadges,
  fetchMyPoints,
  saveGamificationConfig,
  saveLeaderboardPrivacy,
  updateBadge,
} from '../controllers/gamificationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect);
router.get('/leaderboard', fetchLeaderboard);
router.get('/my-points', authorizeRoles('student'), fetchMyPoints);
router.patch('/privacy', authorizeRoles('student'), saveLeaderboardPrivacy);
router.patch('/config', authorizeRoles('admin'), saveGamificationConfig);
router.post('/points/award', authorizeRoles('admin'), awardSpecialPoints);

router.get('/badges/my', authorizeRoles('student'), fetchMyBadges);
router.get('/badges/admin', authorizeRoles('admin'), fetchAdminBadges);
router.post('/badges', authorizeRoles('admin'), createBadge);
router.put('/badges/:badgeId', authorizeRoles('admin'), updateBadge);
router.post('/badges/:badgeId/award', authorizeRoles('admin'), awardBadgeManually);

export default router;
