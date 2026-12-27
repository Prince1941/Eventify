import { Router } from 'express';
import {
  downloadEventIcs,
  downloadMyCalendarIcs,
  fetchMyCalendar,
} from '../controllers/calendarController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.get('/event/:eventId/ics', downloadEventIcs);
router.get('/my', protect, authorizeRoles('student'), fetchMyCalendar);
router.get('/my/ics', protect, authorizeRoles('student'), downloadMyCalendarIcs);

export default router;
