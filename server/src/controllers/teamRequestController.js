import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  createTeamRequest,
  deleteTeamRequest,
  listTeamRequests,
  updateTeamRequestStatus,
} from '../services/teamRequestService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getEventTeamRequests = asyncHandler(async (req, res) => {
  const items = await listTeamRequests(req.params.eventId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Team matching requests loaded.',
    data: items,
  });
});

export const postTeamRequest = asyncHandler(async (req, res) => {
  const created = await createTeamRequest(
    req.params.eventId,
    req.user,
    req.body
  );
  return sendSuccess(res, {
    status: 201,
    message: 'Team matching request posted.',
    data: created,
  });
});

export const patchTeamRequestStatus = asyncHandler(async (req, res) => {
  const updated = await updateTeamRequestStatus(
    req.params.id,
    req.user,
    req.body.status
  );
  return sendSuccess(res, {
    status: 200,
    message: 'Team request status updated.',
    data: updated,
  });
});

export const removeTeamRequest = asyncHandler(async (req, res) => {
  const deleted = await deleteTeamRequest(req.params.id, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Team request removed.',
    data: deleted,
  });
});
