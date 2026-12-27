import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  applyForVolunteerRole,
  assignVolunteerShift,
  checkInVolunteer,
  checkOutVolunteer,
  correctVolunteerAttendanceAdmin,
  createVolunteerOpportunity,
  exportVolunteersCsv,
  issueVolunteerCertificateAdmin,
  listMyVolunteerApplications,
  listVolunteerApplicationsAdmin,
  listVolunteerOpportunities,
  respondVolunteerAssignment,
  reviewVolunteerApplication,
  updateVolunteerOpportunity,
  verifyVolunteerCompletion,
} from '../services/volunteerService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchVolunteerOpportunities = asyncHandler(async (req, res) => {
  const list = await listVolunteerOpportunities(req.query, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Volunteer opportunities loaded.',
    data: list,
  });
});

export const addVolunteerOpportunity = asyncHandler(async (req, res) => {
  const opp = await createVolunteerOpportunity(req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: `Volunteer opportunity "${opp.title}" created.`,
    data: opp,
  });
});

export const editVolunteerOpportunity = asyncHandler(async (req, res) => {
  const opp = await updateVolunteerOpportunity(req.params.oppId, req.body);
  return sendSuccess(res, {
    status: 200,
    message: `Volunteer opportunity "${opp.title}" updated.`,
    data: opp,
  });
});

export const applyVolunteer = asyncHandler(async (req, res) => {
  const app = await applyForVolunteerRole(req.params.oppId, req.user, req.body);
  return sendSuccess(res, {
    status: 201,
    message: `Volunteer application ${app.applicationCode} submitted.`,
    data: app,
  });
});

export const fetchMyVolunteerApplications = asyncHandler(async (req, res) => {
  const list = await listMyVolunteerApplications(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Your volunteer applications loaded.',
    data: list,
  });
});

export const respondVolunteerShift = asyncHandler(async (req, res) => {
  const app = await respondVolunteerAssignment(
    req.params.appId,
    req.user,
    req.body.decision
  );
  return sendSuccess(res, {
    status: 200,
    message: `Shift assignment ${app.status}.`,
    data: app,
  });
});

export const fetchAdminVolunteerApplications = asyncHandler(async (req, res) => {
  const data = await listVolunteerApplicationsAdmin(req.query, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Volunteer roster loaded.',
    data,
  });
});

export const downloadVolunteersCsv = asyncHandler(async (req, res) => {
  const csv = await exportVolunteersCsv(req.query, req.user);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="eventify-volunteers-${new Date().toISOString().slice(0, 10)}.csv"`
  );
  return res.status(200).send(csv);
});

export const reviewVolunteerApp = asyncHandler(async (req, res) => {
  const app = await reviewVolunteerApplication(
    req.params.appId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: `Application ${app.status}.`,
    data: app,
  });
});

export const assignVolunteer = asyncHandler(async (req, res) => {
  const app = await assignVolunteerShift(req.params.appId, req.body, req.user);
  return sendSuccess(res, {
    status: 200,
    message: `Assigned shift "${app.assignedShiftName}".`,
    data: app,
  });
});

export const volunteerCheckIn = asyncHandler(async (req, res) => {
  const app = await checkInVolunteer(req.params.appId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Volunteer checked in.',
    data: app,
  });
});

export const volunteerCheckOut = asyncHandler(async (req, res) => {
  const app = await checkOutVolunteer(req.params.appId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: `Volunteer checked out (${app.hoursWorked} hr(s)).`,
    data: app,
  });
});

export const verifyVolunteer = asyncHandler(async (req, res) => {
  const app = await verifyVolunteerCompletion(
    req.params.appId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: 'Volunteer duty completion verified.',
    data: app,
  });
});

export const correctVolunteer = asyncHandler(async (req, res) => {
  const app = await correctVolunteerAttendanceAdmin(
    req.params.appId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: 'Manual audit correction logged.',
    data: app,
  });
});

export const issueVolunteerCert = asyncHandler(async (req, res) => {
  const cert = await issueVolunteerCertificateAdmin(
    req.params.appId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 201,
    message: `Volunteer certificate ${cert.certificateCode} issued.`,
    data: cert,
  });
});
