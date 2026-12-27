import { Router } from 'express';
import {
  downloadDepartmentReportsCsv,
  fetchAdvancedAnalytics,
  fetchAuditLogs,
  fetchBulkJobs,
  fetchDepartmentReports,
  fetchSingleBulkJob,
  patchUserPermissions,
  postBulkExecute,
  postBulkExportParticipants,
  postRetryBulkJob,
} from '../controllers/adminEnterpriseController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect, authorizeRoles('admin'));

// Module 1: Advanced Analytics
router.get('/analytics/advanced', fetchAdvancedAnalytics);

// Module 2: Bulk Operations
router.post('/bulk/execute', postBulkExecute);
router.post('/bulk/export', postBulkExportParticipants);
router.get('/bulk/jobs', fetchBulkJobs);
router.get('/bulk/jobs/:jobId', fetchSingleBulkJob);
router.post('/bulk/jobs/:jobId/retry', postRetryBulkJob);

// Module 3: Immutable Activity / Audit Logs (GET-only)
router.get('/audit-logs', fetchAuditLogs);
router.patch('/users/:userId/permissions', patchUserPermissions);

// Module 4: Department-wise Reports
router.get('/reports/departments', fetchDepartmentReports);
router.get('/reports/departments/export', downloadDepartmentReportsCsv);

export default router;
