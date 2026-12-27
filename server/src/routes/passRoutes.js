import { Router } from 'express';
import {
  getMyPasses,
  getRegistrationPass,
  reissuePass,
  revokePass,
  verifyPass,
} from '../controllers/passController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.get('/my', protect, authorizeRoles('student'), getMyPasses);
router.get('/registration/:registrationId', protect, getRegistrationPass);
router.post(
  '/registration/:registrationId/revoke',
  protect,
  authorizeRoles('admin'),
  revokePass
);
router.post(
  '/registration/:registrationId/reissue',
  protect,
  authorizeRoles('admin'),
  reissuePass
);
router.post('/verify', protect, authorizeRoles('admin', 'organizer'), verifyPass);

export default router;
