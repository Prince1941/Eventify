import { Router } from 'express';
import {
  fetchAdminFeedback,
  fetchEventFeedbackSummary,
  fetchFeedbackEligibility,
  fetchMyFeedbackEvents,
  moderateFeedback,
  postEventFeedback,
} from '../controllers/feedbackController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.get('/event/:eventId', fetchEventFeedbackSummary);

router.use(protect);
router.get('/my-eligible', authorizeRoles('student'), fetchMyFeedbackEvents);
router.get('/event/:eventId/eligibility', authorizeRoles('student'), fetchFeedbackEligibility);
router.post('/event/:eventId', authorizeRoles('student'), postEventFeedback);
router.get('/admin', authorizeRoles('admin'), fetchAdminFeedback);
router.patch('/:feedbackId/moderate', authorizeRoles('admin'), moderateFeedback);

export default router;
