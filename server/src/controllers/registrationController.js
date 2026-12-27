import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  cancelStudentRegistration,
  getRegistrationDetails,
  listAdminRegistrations,
  listStudentRegistrations,
  submitRegistration,
  updateRegistrationStatusAdmin,
} from '../services/registrationService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const registerForEvent = asyncHandler(async (req, res) => {
  const registration = await submitRegistration(
    req.params.eventId,
    req.user,
    req.body
  );
  return sendSuccess(res, {
    status: 201,
    message: `Registration ${registration.registrationCode} submitted and pending approval.`,
    data: registration,
  });
});

export const getMyRegistrations = asyncHandler(async (req, res) => {
  const includeInactive = req.query.includeInactive !== 'false';
  const registrations = await listStudentRegistrations(req.user, {
    includeInactive,
  });
  return sendSuccess(res, {
    status: 200,
    message: 'Your registrations fetched.',
    data: registrations,
  });
});

export const getAdminRegistrations = asyncHandler(async (req, res) => {
  const registrations = await listAdminRegistrations(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'All registrations fetched.',
    data: registrations,
  });
});

export const getSingleRegistration = asyncHandler(async (req, res) => {
  const registration = await getRegistrationDetails(req.params.id, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Registration details fetched.',
    data: registration,
  });
});

export const updateRegistrationStatus = asyncHandler(async (req, res) => {
  const registration = await updateRegistrationStatusAdmin(
    req.params.id,
    req.body.status,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: `Registration status updated to ${registration.status}.`,
    data: registration,
  });
});

export const cancelMyRegistration = asyncHandler(async (req, res) => {
  const registration = await cancelStudentRegistration(req.params.id, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Registration cancelled successfully.',
    data: registration,
  });
});
