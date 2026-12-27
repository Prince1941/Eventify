import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  changeUserPassword,
  loginUser,
  registerUser,
  requestPasswordReset,
  resetUserPassword,
  updateUserProfile,
} from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.body);
  return sendSuccess(res, {
    status: 201,
    message: 'Account registered successfully.',
    data: result,
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body);
  return sendSuccess(res, {
    status: 200,
    message: 'Login successful.',
    data: result,
  });
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    status: 200,
    message: 'Profile loaded.',
    data: { user: req.user },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await updateUserProfile(req.user._id, req.body);
  return sendSuccess(res, {
    status: 200,
    message: 'Profile updated successfully.',
    data: { user },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const result = await changeUserPassword(req.user._id, req.body);
  return sendSuccess(res, {
    status: 200,
    message: 'Password updated successfully.',
    data: result,
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await requestPasswordReset(req.body);
  return sendSuccess(res, {
    status: 200,
    message: result.message,
    data: result,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await resetUserPassword(req.body);
  return sendSuccess(res, {
    status: 200,
    message: 'Password reset successfully. You can now sign in.',
    data: result,
  });
});
