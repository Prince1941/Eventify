import { asyncHandler } from '../middleware/errorMiddleware.js';
import { getAdminAnalytics } from '../services/registrationService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchAdminAnalytics = asyncHandler(async (req, res) => {
  const analytics = await getAdminAnalytics();
  return sendSuccess(res, {
    status: 200,
    message: 'Admin analytics computed.',
    data: analytics,
  });
});
