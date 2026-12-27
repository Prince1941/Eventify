import { asyncHandler } from '../middleware/errorMiddleware.js';
import { loginUser, registerUser, updateUserProfile } from '../services/authService.js';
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
