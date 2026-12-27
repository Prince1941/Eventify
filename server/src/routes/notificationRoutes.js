import { Router } from 'express';
import {
  getMyNotifications,
  getPreferences,
  markAllRead,
  markOneRead,
  triggerRemindersRun,
  updatePreferences,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect);
router.get('/', getMyNotifications);
router.get('/preferences', getPreferences);
router.patch('/preferences', updatePreferences);
router.patch('/read-all', markAllRead);
router.patch('/:id/read', markOneRead);
router.post('/reminders/run', authorizeRoles('admin'), triggerRemindersRun);

export default router;
