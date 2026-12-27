import { Router } from 'express';
import {
  fetchMyRecommendations,
  fetchRecommendationAnalytics,
  toggleWishlist,
  trackClick,
  trackExplore,
} from '../controllers/recommendationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.get(
  '/',
  protect,
  authorizeRoles('student'),
  fetchMyRecommendations
);
router.post(
  '/wishlist/:eventId',
  protect,
  authorizeRoles('student'),
  toggleWishlist
);
router.post('/explore', protect, authorizeRoles('student'), trackExplore);
router.post(
  '/click/:eventId',
  protect,
  authorizeRoles('student'),
  trackClick
);
router.get(
  '/analytics',
  protect,
  authorizeRoles('admin'),
  fetchRecommendationAnalytics
);

export default router;
