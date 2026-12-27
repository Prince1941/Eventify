import { Router } from 'express';
import {
  cancelMyRegistration,
  getAdminRegistrations,
  getMyRegistrations,
  getSingleRegistration,
  registerForEvent,
  updateRegistrationStatus,
} from '../controllers/registrationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.get('/my', protect, authorizeRoles('student'), getMyRegistrations);
router.get('/admin', protect, authorizeRoles('admin'), getAdminRegistrations);
router.post(
  '/event/:eventId',
  protect,
  authorizeRoles('student'),
  registerForEvent
);
router.get('/:id', protect, getSingleRegistration);
router.patch(
  '/:id/status',
  protect,
  authorizeRoles('admin'),
  updateRegistrationStatus
);
router.patch(
  '/:id/cancel',
  protect,
  authorizeRoles('student'),
  cancelMyRegistration
);

export default router;
