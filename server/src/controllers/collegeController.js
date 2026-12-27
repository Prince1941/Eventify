import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  adminApproveCollegeSubmission,
  adminCreateVerifiedCollege,
  adminGetCollegeAnalytics,
  adminListColleges,
  adminListCollegeSubmissions,
  adminMergeCollegeSubmission,
  adminRejectCollegeSubmission,
  adminUpdateCollege,
  findSimilarCollegesInCity,
  listCitiesByState,
  listStatesWithStats,
  searchApprovedColleges,
} from '../services/collegeService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getStates = asyncHandler(async (_req, res) => {
  const states = await listStatesWithStats();
  return sendSuccess(res, {
    status: 200,
    message: 'Indian states and union territories loaded.',
    data: { states },
  });
});

export const getCities = asyncHandler(async (req, res) => {
  const cities = await listCitiesByState(req.query.state, req.query.q);
  return sendSuccess(res, {
    status: 200,
    message: 'Cities loaded for state.',
    data: { cities },
  });
});

export const searchColleges = asyncHandler(async (req, res) => {
  const colleges = await searchApprovedColleges({
    state: req.query.state,
    city: req.query.city,
    q: req.query.q,
    limit: req.query.limit,
  });
  return sendSuccess(res, {
    status: 200,
    message: 'Approved colleges loaded.',
    data: { colleges },
  });
});

export const checkSimilarColleges = asyncHandler(async (req, res) => {
  const matches = await findSimilarCollegesInCity({
    state: req.query.state,
    city: req.query.city,
    name: req.query.name,
  });
  return sendSuccess(res, {
    status: 200,
    message: 'Similar college check complete.',
    data: matches,
  });
});

export const fetchAdminColleges = asyncHandler(async (req, res) => {
  const result = await adminListColleges(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Colleges fetched.',
    data: result,
  });
});

export const createAdminCollege = asyncHandler(async (req, res) => {
  const college = await adminCreateVerifiedCollege(req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: 'College added to verified directory.',
    data: { college },
  });
});

export const updateAdminCollege = asyncHandler(async (req, res) => {
  const college = await adminUpdateCollege(req.params.collegeId, req.body, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'College updated successfully.',
    data: { college },
  });
});

export const fetchAdminSubmissions = asyncHandler(async (req, res) => {
  const result = await adminListCollegeSubmissions(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'College submissions fetched.',
    data: result,
  });
});

export const approveSubmission = asyncHandler(async (req, res) => {
  const result = await adminApproveCollegeSubmission(
    req.params.submissionId,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: 'College submission approved and linked to students.',
    data: result,
  });
});

export const rejectSubmission = asyncHandler(async (req, res) => {
  const result = await adminRejectCollegeSubmission(
    req.params.submissionId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: 'College submission rejected.',
    data: result,
  });
});

export const mergeSubmission = asyncHandler(async (req, res) => {
  const result = await adminMergeCollegeSubmission(
    req.params.submissionId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: 'College submission merged with existing verified college.',
    data: result,
  });
});

export const fetchAdminCollegeAnalytics = asyncHandler(async (_req, res) => {
  const analytics = await adminGetCollegeAnalytics();
  return sendSuccess(res, {
    status: 200,
    message: 'College-wise analytics calculated.',
    data: analytics,
  });
});
