import { asyncHandler } from '../middleware/errorMiddleware.js';
import { listAuditLogsAdmin } from '../services/auditLogService.js';
import { updateUserPermissionsAdmin } from '../services/authService.js';
import {
  exportSelectedParticipantsCsv,
  getBulkJobById,
  listBulkJobsAdmin,
  retryFailedBulkJob,
  startBulkOperation,
} from '../services/bulkOperationService.js';
import {
  exportDepartmentReportsCsv,
  getAdvancedAdminAnalytics,
  getDepartmentReports,
} from '../services/enterpriseAnalyticsService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchAdvancedAnalytics = asyncHandler(async (req, res) => {
  const data = await getAdvancedAdminAnalytics(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Advanced enterprise analytics computed.',
    data,
  });
});

export const fetchDepartmentReports = asyncHandler(async (req, res) => {
  const data = await getDepartmentReports(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Department-wise & academic-year reports loaded.',
    data,
  });
});

export const downloadDepartmentReportsCsv = asyncHandler(async (req, res) => {
  const csv = await exportDepartmentReportsCsv(req.query);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="eventify-department-reports-${new Date().toISOString().slice(0, 10)}.csv"`
  );
  return res.status(200).send(csv);
});

export const fetchAuditLogs = asyncHandler(async (req, res) => {
  const data = await listAuditLogsAdmin(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Audit logs loaded.',
    data,
  });
});

export const postBulkExecute = asyncHandler(async (req, res) => {
  const result = await startBulkOperation(req.body, req.user);
  return sendSuccess(res, {
    status: result.asyncQueued ? 202 : 200,
    message: result.asyncQueued
      ? `Bulk job ${result.job.jobCode} queued for background processing.`
      : `Bulk job ${result.job.jobCode} finished (${result.job.status}).`,
    data: result,
  });
});

export const postBulkExportParticipants = asyncHandler(async (req, res) => {
  const csv = await exportSelectedParticipantsCsv(req.body?.ids, req.user);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="eventify-selected-participants-${new Date().toISOString().slice(0, 10)}.csv"`
  );
  return res.status(200).send(csv);
});

export const fetchBulkJobs = asyncHandler(async (req, res) => {
  const jobs = await listBulkJobsAdmin(req.query?.limit);
  return sendSuccess(res, {
    status: 200,
    message: 'Bulk jobs loaded.',
    data: jobs,
  });
});

export const fetchSingleBulkJob = asyncHandler(async (req, res) => {
  const job = await getBulkJobById(req.params.jobId);
  return sendSuccess(res, {
    status: 200,
    message: 'Bulk job details loaded.',
    data: job,
  });
});

export const postRetryBulkJob = asyncHandler(async (req, res) => {
  const job = await retryFailedBulkJob(req.params.jobId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: `Retry job ${job.jobCode} completed (${job.status}).`,
    data: job,
  });
});

export const patchUserPermissions = asyncHandler(async (req, res) => {
  const updated = await updateUserPermissionsAdmin(
    req.params.userId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: 'User permissions updated cleanly.',
    data: updated,
  });
});
