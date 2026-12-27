import { Router } from 'express';
import {
  downloadAttendanceCsv,
  fetchAttendanceDashboard,
  fetchEventAttendance,
  recordAttendance,
} from '../controllers/attendanceController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect, authorizeRoles('admin', 'organizer'));
router.get('/dashboard', fetchAttendanceDashboard);
router.get('/export', downloadAttendanceCsv);
router.get('/event/:eventId', fetchEventAttendance);
router.post('/event/:eventId', recordAttendance);

export default router;
