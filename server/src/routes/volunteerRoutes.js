import { Router } from 'express';
import {
  addVolunteerOpportunity,
  applyVolunteer,
  assignVolunteer,
  correctVolunteer,
  downloadVolunteersCsv,
  editVolunteerOpportunity,
  fetchAdminVolunteerApplications,
  fetchMyVolunteerApplications,
  fetchVolunteerOpportunities,
  issueVolunteerCert,
  respondVolunteerShift,
  reviewVolunteerApp,
  verifyVolunteer,
  volunteerCheckIn,
  volunteerCheckOut,
} from '../controllers/volunteerController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect);
router.get('/opportunities', fetchVolunteerOpportunities);
router.post('/opportunities', authorizeRoles('admin'), addVolunteerOpportunity);
router.put('/opportunities/:oppId', authorizeRoles('admin'), editVolunteerOpportunity);

router.post('/opportunities/:oppId/apply', authorizeRoles('student'), applyVolunteer);
router.get('/my', authorizeRoles('student'), fetchMyVolunteerApplications);
router.patch('/applications/:appId/respond', authorizeRoles('student'), respondVolunteerShift);

router.get('/applications', authorizeRoles('admin', 'organizer'), fetchAdminVolunteerApplications);
router.get('/export', authorizeRoles('admin', 'organizer'), downloadVolunteersCsv);
router.patch('/applications/:appId/review', authorizeRoles('admin'), reviewVolunteerApp);
router.patch('/applications/:appId/assign', authorizeRoles('admin'), assignVolunteer);
router.post('/applications/:appId/check-in', authorizeRoles('admin', 'organizer'), volunteerCheckIn);
router.post('/applications/:appId/check-out', authorizeRoles('admin', 'organizer'), volunteerCheckOut);
router.post('/applications/:appId/verify', authorizeRoles('admin', 'organizer'), verifyVolunteer);
router.patch('/applications/:appId/correct', authorizeRoles('admin'), correctVolunteer);
router.post('/applications/:appId/certificate', authorizeRoles('admin'), issueVolunteerCert);

export default router;
