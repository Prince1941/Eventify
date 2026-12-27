import { Router } from 'express';
import {
  approveSubmission,
  checkSimilarColleges,
  createAdminCollege,
  fetchAdminCollegeAnalytics,
  fetchAdminColleges,
  fetchAdminSubmissions,
  getCities,
  getStates,
  mergeSubmission,
  rejectSubmission,
  searchColleges,
  updateAdminCollege,
} from '../controllers/collegeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

// Public directory lookup endpoints for signup & registration
router.get('/states', getStates);
router.get('/cities', getCities);
router.get('/search', searchColleges);
router.get('/similar', checkSimilarColleges);

// Admin-only college verification, management & analytics endpoints
router.get('/admin/analytics', protect, authorizeRoles('admin'), fetchAdminCollegeAnalytics);
router.get('/admin/colleges', protect, authorizeRoles('admin'), fetchAdminColleges);
router.post('/admin/colleges', protect, authorizeRoles('admin'), createAdminCollege);
router.patch('/admin/colleges/:collegeId', protect, authorizeRoles('admin'), updateAdminCollege);
router.get('/admin/submissions', protect, authorizeRoles('admin'), fetchAdminSubmissions);
router.post(
  '/admin/submissions/:submissionId/approve',
  protect,
  authorizeRoles('admin'),
  approveSubmission
);
router.post(
  '/admin/submissions/:submissionId/reject',
  protect,
  authorizeRoles('admin'),
  rejectSubmission
);
router.post(
  '/admin/submissions/:submissionId/merge',
  protect,
  authorizeRoles('admin'),
  mergeSubmission
);

export default router;
