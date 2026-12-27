import apiClient, { unwrapResponse } from './api';

export async function getIndianStates() {
  const response = await apiClient.get('/colleges/states');
  const data = unwrapResponse(response);
  return Array.isArray(data?.states) ? data.states : [];
}

export async function getCitiesByState(state, q = '') {
  if (!state) return [];
  const response = await apiClient.get('/colleges/cities', {
    params: { state, ...(q ? { q } : {}) },
  });
  const data = unwrapResponse(response);
  return Array.isArray(data?.cities) ? data.cities : [];
}

export async function searchApprovedColleges({ state, city, q, limit = 20 }) {
  const response = await apiClient.get('/colleges/search', {
    params: { state, city, q, limit },
  });
  const data = unwrapResponse(response);
  return Array.isArray(data?.colleges) ? data.colleges : [];
}

export async function checkSimilarColleges({ state, city, name }) {
  const response = await apiClient.get('/colleges/similar', {
    params: { state, city, name },
  });
  return unwrapResponse(response) || { approvedMatches: [], pendingMatches: [] };
}

export async function adminListColleges(params = {}) {
  const response = await apiClient.get('/colleges/admin/colleges', { params });
  return unwrapResponse(response);
}

export async function adminCreateCollege(payload) {
  const response = await apiClient.post('/colleges/admin/colleges', payload);
  return unwrapResponse(response);
}

export async function adminUpdateCollege(collegeId, payload) {
  const response = await apiClient.patch(
    `/colleges/admin/colleges/${encodeURIComponent(collegeId)}`,
    payload
  );
  return unwrapResponse(response);
}

export async function adminListCollegeSubmissions(params = {}) {
  const response = await apiClient.get('/colleges/admin/submissions', {
    params,
  });
  return unwrapResponse(response);
}

export async function adminApproveCollegeSubmission(submissionId) {
  const response = await apiClient.post(
    `/colleges/admin/submissions/${encodeURIComponent(submissionId)}/approve`
  );
  return unwrapResponse(response);
}

export async function adminRejectCollegeSubmission(submissionId, reason) {
  const response = await apiClient.post(
    `/colleges/admin/submissions/${encodeURIComponent(submissionId)}/reject`,
    { reason }
  );
  return unwrapResponse(response);
}

export async function adminMergeCollegeSubmission(submissionId, targetCollegeId) {
  const response = await apiClient.post(
    `/colleges/admin/submissions/${encodeURIComponent(submissionId)}/merge`,
    { targetCollegeId }
  );
  return unwrapResponse(response);
}

export async function adminGetCollegeAnalytics() {
  const response = await apiClient.get('/colleges/admin/analytics');
  return unwrapResponse(response);
}
