import { Router } from 'express';
import {
  acceptOffer,
  cancelWaitlistEntry,
  fetchAdminWaitlist,
  fetchMyWaitlist,
  joinWaitlist,
  triggerWaitlistProcessing,
} from '../controllers/waitlistController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect);
router.get('/my', authorizeRoles('student'), fetchMyWaitlist);
router.post('/event/:eventId', authorizeRoles('student'), joinWaitlist);
router.post('/:entryId/accept', authorizeRoles('student'), acceptOffer);
router.post('/:entryId/decline', cancelWaitlistEntry);
router.get('/admin', authorizeRoles('admin'), fetchAdminWaitlist);
router.post('/event/:eventId/process', authorizeRoles('admin'), triggerWaitlistProcessing);

export default router;
