import { Router } from 'express';
import {
  deleteWishlistEvent,
  fetchMyWishlist,
  saveWishlistEvent,
  updateWishlistPrefs,
} from '../controllers/wishlistController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect, authorizeRoles('student'));
router.get('/', fetchMyWishlist);
router.post('/:eventId', saveWishlistEvent);
router.patch('/:eventId/preferences', updateWishlistPrefs);
router.delete('/:eventId', deleteWishlistEvent);

export default router;
