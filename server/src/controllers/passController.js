import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  getPassForRegistration,
  listStudentPasses,
  reissuePassAdmin,
  revokePassAdmin,
  verifyAndCheckInPass,
} from '../services/passService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getMyPasses = asyncHandler(async (req, res) => {
  const passes = await listStudentPasses(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Student event passes fetched.',
    data: passes,
  });
});

export const getRegistrationPass = asyncHandler(async (req, res) => {
  const pass = await getPassForRegistration(req.params.registrationId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Event pass fetched.',
    data: pass,
  });
});

export const revokePass = asyncHandler(async (req, res) => {
  const pass = await revokePassAdmin(
    req.params.registrationId,
    req.user,
    req.body?.reason
  );
  return sendSuccess(res, {
    status: 200,
    message: `Pass ${pass.passCode} revoked successfully.`,
    data: pass,
  });
});

export const reissuePass = asyncHandler(async (req, res) => {
  const pass = await reissuePassAdmin(req.params.registrationId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: `Pass ${pass.passCode} reissued successfully.`,
    data: pass,
  });
});

export const verifyPass = asyncHandler(async (req, res) => {
  const result = await verifyAndCheckInPass(req.body, req.user);
  return sendSuccess(res, {
    status: 200,
    message: result.message || 'Pass verified successfully.',
    data: result,
  });
});
