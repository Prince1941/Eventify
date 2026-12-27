import apiClient, { unwrapResponse } from './api';
import {
  getAllParticipantsFromRegistration,
  getParticipantCount,
  getPrimaryParticipant,
  isActiveRegistrationStatus,
  normalizeEventConfig,
  normalizeRegistrationStatus,
} from './storage';

export const EVENT_CATEGORIES = [
  'Technical',
  'Cultural',
  'Workshop',
  'Sports',
  'Seminar',
];

export {
  getAllParticipantsFromRegistration,
  getParticipantCount,
  getPrimaryParticipant,
  isActiveRegistrationStatus,
  normalizeEventConfig,
  normalizeRegistrationStatus,
};

function normalizeEvent(event) {
  if (!event) return null;
  const configured = normalizeEventConfig(event);
  return {
    ...configured,
    id: event.id || event._id || event.legacyId,
    title: event.title || '',
    description: event.description || '',
    category: event.category || 'Technical',
    date: event.date || '',
    time: event.time || '',
    venue: event.venue || '',
    organizer: event.organizer || '',
    image: event.image || '',
    createdAt: event.createdAt || event.date || new Date().toISOString(),
  };
}

/**
 * Pure helper: calculate available participant seats from an event object.
 */
export function getAvailableSeats(event) {
  if (!event) return 0;
  const capacity = Number(event.capacity) || 0;
  const active = Number(event.registeredCount) || 0;
  return Math.max(0, capacity - active);
}

/**
 * Pure helper: summarize registration occupancy directly from an event object
 * or an explicit registrations array.
 */
export function getEventRegistrationSummary(eventOrId, registrations = []) {
  if (eventOrId && typeof eventOrId === 'object') {
    const occupancy = Number(eventOrId.registeredCount) || 0;
    return {
      trackedCount: occupancy,
      trackedParticipants: occupancy,
      recordedOccupancy: occupancy,
      totalCount: occupancy,
    };
  }

  const activeRecords = (registrations || []).filter(
    (reg) =>
      reg.eventId === eventOrId && isActiveRegistrationStatus(reg.status)
  );
  const trackedParticipants = activeRecords.reduce(
    (sum, reg) => sum + getParticipantCount(reg),
    0
  );
  return {
    trackedCount: activeRecords.length,
    trackedParticipants,
    recordedOccupancy: trackedParticipants,
    totalCount: trackedParticipants,
  };
}

// ---------- Events API ----------

export async function getAllEvents(params = {}) {
  const response = await apiClient.get('/events', { params });
  const list = unwrapResponse(response);
  return Array.isArray(list) ? list.map(normalizeEvent) : [];
}

export async function getEventById(eventId) {
  if (!eventId) return null;
  const response = await apiClient.get(`/events/${encodeURIComponent(eventId)}`);
  return normalizeEvent(unwrapResponse(response));
}

export async function createEvent(eventData) {
  try {
    const response = await apiClient.post('/events', eventData);
    return {
      success: true,
      event: normalizeEvent(unwrapResponse(response)),
      message: response?.data?.message || 'Event created successfully.',
    };
  } catch (err) {
    return {
      success: false,
      message: err.message,
      errors: err.errors || null,
    };
  }
}

export async function updateEvent(eventId, updates) {
  try {
    const response = await apiClient.put(
      `/events/${encodeURIComponent(eventId)}`,
      updates
    );
    return {
      success: true,
      event: normalizeEvent(unwrapResponse(response)),
      message: response?.data?.message || 'Event updated successfully.',
    };
  } catch (err) {
    return {
      success: false,
      message: err.message,
      errors: err.errors || null,
    };
  }
}

export async function removeEvent(eventId, { force = false } = {}) {
  try {
    const response = await apiClient.delete(
      `/events/${encodeURIComponent(eventId)}`,
      { params: force ? { force: 'true' } : {} }
    );
    return {
      success: true,
      event: unwrapResponse(response),
      message: response?.data?.message || 'Event deleted successfully.',
    };
  } catch (err) {
    return {
      success: false,
      blocked: err.status === 409,
      message: err.message,
    };
  }
}

// ---------- Registrations API ----------

export async function getMyRegistrations(includeInactive = true) {
  const response = await apiClient.get('/registrations/my', {
    params: { includeInactive: String(includeInactive) },
  });
  const list = unwrapResponse(response);
  return Array.isArray(list) ? list : [];
}

export async function getAllRegistrationsAdmin(filters = {}) {
  const response = await apiClient.get('/registrations/admin', {
    params: filters,
  });
  const list = unwrapResponse(response);
  return Array.isArray(list) ? list : [];
}

export async function registerStudentForEvent(eventId, registrationPayload) {
  try {
    const response = await apiClient.post(
      `/registrations/event/${encodeURIComponent(eventId)}`,
      registrationPayload
    );
    return {
      success: true,
      registration: unwrapResponse(response),
      message: response?.data?.message || 'Registration submitted successfully.',
    };
  } catch (err) {
    return {
      success: false,
      message: err.message,
      errors: err.errors || null,
    };
  }
}

export async function cancelStudentRegistration(registrationId) {
  try {
    const response = await apiClient.patch(
      `/registrations/${encodeURIComponent(registrationId)}/cancel`
    );
    return {
      success: true,
      registration: unwrapResponse(response),
      message: response?.data?.message || 'Registration cancelled successfully.',
    };
  } catch (err) {
    return {
      success: false,
      message: err.message,
    };
  }
}

export async function updateRegistrationStatusAdmin(registrationId, status) {
  try {
    const response = await apiClient.patch(
      `/registrations/${encodeURIComponent(registrationId)}/status`,
      { status }
    );
    return {
      success: true,
      registration: unwrapResponse(response),
      message: response?.data?.message || 'Registration status updated.',
    };
  } catch (err) {
    return {
      success: false,
      message: err.message,
    };
  }
}

// ---------- Analytics & Migration API ----------

export async function getAdminAnalyticsData() {
  const response = await apiClient.get('/analytics/admin');
  return unwrapResponse(response);
}

export async function migrateLegacyLocalStorage(payload) {
  try {
    const response = await apiClient.post('/migrate/local-storage', payload);
    return {
      success: true,
      summary: unwrapResponse(response),
      message: response?.data?.message || 'Migration completed.',
    };
  } catch (err) {
    return {
      success: false,
      message: err.message,
    };
  }
}

// ---------- Notifications API ----------

export async function getMyNotifications(params = {}) {
  const response = await apiClient.get('/notifications', { params });
  return (
    unwrapResponse(response) || {
      notifications: [],
      unreadCount: 0,
      totalCount: 0,
      page: 1,
      totalPages: 1,
      hasMore: false,
    }
  );
}

export async function markNotificationRead(notificationId) {
  const response = await apiClient.patch(
    `/notifications/${encodeURIComponent(notificationId)}/read`
  );
  return unwrapResponse(response);
}

export async function markAllNotificationsRead() {
  const response = await apiClient.patch('/notifications/read-all');
  return unwrapResponse(response);
}

export async function getNotificationPreferences() {
  const response = await apiClient.get('/notifications/preferences');
  return unwrapResponse(response);
}

export async function updateNotificationPreferences(preferences) {
  const response = await apiClient.patch('/notifications/preferences', preferences);
  return unwrapResponse(response);
}

export async function triggerEventRemindersRun() {
  const response = await apiClient.post('/notifications/reminders/run');
  return unwrapResponse(response);
}

// ---------- Attendance & Certificates API ----------

export async function getAttendanceDashboard(params = {}) {
  const response = await apiClient.get('/attendance/dashboard', { params });
  return unwrapResponse(response);
}

export async function getEventAttendance(eventId) {
  const response = await apiClient.get(
    `/attendance/event/${encodeURIComponent(eventId)}`
  );
  return unwrapResponse(response);
}

export async function markEventAttendance(eventId, payload) {
  const response = await apiClient.post(
    `/attendance/event/${encodeURIComponent(eventId)}`,
    payload
  );
  return unwrapResponse(response);
}

export async function getMyCertificates() {
  const response = await apiClient.get('/certificates/my');
  return unwrapResponse(response) || [];
}

export async function getEventCertificates(eventId) {
  const response = await apiClient.get(
    `/certificates/event/${encodeURIComponent(eventId)}`
  );
  return unwrapResponse(response) || [];
}

export async function getEventCertificateOverview(eventId) {
  const response = await apiClient.get(
    `/certificates/event/${encodeURIComponent(eventId)}/overview`
  );
  return unwrapResponse(response);
}

export async function issueEventCertificate(eventId, payload) {
  const response = await apiClient.post(
    `/certificates/event/${encodeURIComponent(eventId)}`,
    payload
  );
  return unwrapResponse(response);
}

export async function bulkIssueEventCertificates(eventId, payload = {}) {
  const response = await apiClient.post(
    `/certificates/event/${encodeURIComponent(eventId)}/bulk`,
    payload
  );
  return unwrapResponse(response);
}

export async function revokeCertificate(certificateId, reason) {
  const response = await apiClient.post(
    `/certificates/${encodeURIComponent(certificateId)}/revoke`,
    { reason }
  );
  return unwrapResponse(response);
}

export async function reissueCertificate(certificateId, payload = {}) {
  const response = await apiClient.post(
    `/certificates/${encodeURIComponent(certificateId)}/reissue`,
    payload
  );
  return unwrapResponse(response);
}

export async function downloadCertificatePdfBlob(certificateId, code = 'certificate') {
  const response = await apiClient.get(
    `/certificates/${encodeURIComponent(certificateId)}/pdf`,
    { responseType: 'blob' }
  );
  const blob = new Blob([response.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${code}.pdf`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function verifyCertificatePublic(certificateCode) {
  const response = await apiClient.get(
    `/certificates/verify/${encodeURIComponent(certificateCode)}`
  );
  return unwrapResponse(response);
}

// ---------- AI Event Recommendations & Wishlist API ----------

export async function getMyRecommendations(params = {}) {
  const response = await apiClient.get('/recommendations', { params });
  return unwrapResponse(response);
}

export async function toggleEventWishlist(eventId) {
  const response = await apiClient.post(
    `/recommendations/wishlist/${encodeURIComponent(eventId)}`
  );
  return unwrapResponse(response);
}

export async function trackCategoryExploration(category) {
  if (!category || category === 'All') return null;
  const response = await apiClient.post('/recommendations/explore', {
    category,
  });
  return unwrapResponse(response);
}

export async function trackRecommendationClick(eventId) {
  const response = await apiClient.post(
    `/recommendations/click/${encodeURIComponent(eventId)}`
  );
  return unwrapResponse(response);
}

export async function getRecommendationAnalytics() {
  const response = await apiClient.get('/recommendations/analytics');
  return unwrapResponse(response);
}

// ---------- AI-Assisted Team Matching & Invitations API ----------

export async function getMyTeamProfile() {
  const response = await apiClient.get('/team-matching/profile');
  return unwrapResponse(response);
}

export async function saveMyTeamProfile(payload) {
  const response = await apiClient.put('/team-matching/profile', payload);
  return unwrapResponse(response);
}

export async function removeMyTeamProfile() {
  const response = await apiClient.delete('/team-matching/profile');
  return unwrapResponse(response);
}

export async function getTeammateSuggestions(eventId) {
  const response = await apiClient.get(
    `/team-matching/suggestions/${encodeURIComponent(eventId)}`
  );
  return unwrapResponse(response);
}

export async function getMyTeamsAndInvites() {
  const response = await apiClient.get('/team-matching/my-teams');
  return (
    unwrapResponse(response) || {
      teams: [],
      receivedInvitations: [],
      sentInvitations: [],
    }
  );
}

export async function createFormingTeam(payload) {
  const response = await apiClient.post('/team-matching/teams', payload);
  return unwrapResponse(response);
}

export async function sendTeamInvite(payload) {
  const response = await apiClient.post('/team-matching/invitations', payload);
  return unwrapResponse(response);
}

export async function respondTeamInvite(invitationId, decision) {
  const response = await apiClient.patch(
    `/team-matching/invitations/${encodeURIComponent(invitationId)}/respond`,
    { decision }
  );
  return unwrapResponse(response);
}

export async function leaveFormingTeam(teamId) {
  const response = await apiClient.post(
    `/team-matching/teams/${encodeURIComponent(teamId)}/leave`
  );
  return unwrapResponse(response);
}

export async function finalizeTeamRegistration(teamId) {
  const response = await apiClient.post(
    `/team-matching/teams/${encodeURIComponent(teamId)}/finalize`
  );
  return unwrapResponse(response);
}

export async function getAdminTeamsOverview(eventId = 'All') {
  const response = await apiClient.get('/team-matching/admin/teams', {
    params: { eventId },
  });
  return unwrapResponse(response);
}

// ---------- Team Finder API ----------

export async function getEventTeamRequests(eventId) {
  const response = await apiClient.get(
    `/team-requests/event/${encodeURIComponent(eventId)}`
  );
  return unwrapResponse(response) || [];
}

export async function createEventTeamRequest(eventId, payload) {
  const response = await apiClient.post(
    `/team-requests/event/${encodeURIComponent(eventId)}`,
    payload
  );
  return unwrapResponse(response);
}

export async function updateTeamRequestStatus(requestId, status) {
  const response = await apiClient.patch(
    `/team-requests/${encodeURIComponent(requestId)}/status`,
    { status }
  );
  return unwrapResponse(response);
}

export async function deleteTeamRequest(requestId) {
  const response = await apiClient.delete(
    `/team-requests/${encodeURIComponent(requestId)}`
  );
  return unwrapResponse(response);
}

// ---------- Digital Event Passes & QR Verification API ----------

export async function getMyPasses() {
  const response = await apiClient.get('/passes/my');
  return unwrapResponse(response) || [];
}

export async function getRegistrationPass(registrationId) {
  const response = await apiClient.get(
    `/passes/registration/${encodeURIComponent(registrationId)}`
  );
  return unwrapResponse(response);
}

export async function revokeRegistrationPass(registrationId, reason = '') {
  try {
    const response = await apiClient.post(
      `/passes/registration/${encodeURIComponent(registrationId)}/revoke`,
      { reason }
    );
    return {
      success: true,
      pass: unwrapResponse(response),
      message: response?.data?.message || 'Pass revoked successfully.',
    };
  } catch (err) {
    return {
      success: false,
      message: err.message || 'Unable to revoke pass.',
    };
  }
}

export async function reissueRegistrationPass(registrationId) {
  try {
    const response = await apiClient.post(
      `/passes/registration/${encodeURIComponent(registrationId)}/reissue`
    );
    return {
      success: true,
      pass: unwrapResponse(response),
      message: response?.data?.message || 'Pass reissued successfully.',
    };
  } catch (err) {
    return {
      success: false,
      message: err.message || 'Unable to reissue pass.',
    };
  }
}

export async function verifyEventPass(payload) {
  const response = await apiClient.post('/passes/verify', payload);
  return unwrapResponse(response);
}

