import { Router } from 'express';
import {
  getEventTeamRequests,
  patchTeamRequestStatus,
  postTeamRequest,
  removeTeamRequest,
} from '../controllers/teamRequestController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.get('/event/:eventId', protect, getEventTeamRequests);
router.post(
  '/event/:eventId',
  protect,
  authorizeRoles('student'),
  postTeamRequest
);
router.patch('/:id/status', protect, patchTeamRequestStatus);
router.delete('/:id', protect, removeTeamRequest);

export default router;
