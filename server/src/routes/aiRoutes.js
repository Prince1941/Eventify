import { Router } from 'express';
import {
  fetchFeedbackInsights,
  fetchPopularityOverview,
  postApplyScheduleSuggestion,
  postAssistantQuery,
  postPredictEventPopularity,
  postSuggestSchedules,
} from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect);

// Module 1: Role-aware Eventify Assistant (Student / Admin / Organizer)
router.post('/assistant', postAssistantQuery);

// Module 2: AI Feedback Analyzer (Admin only)
router.get('/feedback-insights', authorizeRoles('admin'), fetchFeedbackInsights);

// Module 3: Event Popularity Prediction (Admin only)
router.get('/popularity', authorizeRoles('admin'), fetchPopularityOverview);
router.post(
  '/popularity/predict/:eventId',
  authorizeRoles('admin'),
  postPredictEventPopularity
);

// Module 4: AI Schedule Optimizer (Admin only)
router.post(
  '/schedule-optimizer/suggest',
  authorizeRoles('admin'),
  postSuggestSchedules
);
router.post(
  '/schedule-optimizer/apply',
  authorizeRoles('admin'),
  postApplyScheduleSuggestion
);

export default router;
