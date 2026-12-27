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

// ---------- Module 1: Venue Booking & Availability API ----------

export async function getAllVenues(params = {}) {
  const response = await apiClient.get('/venues', { params });
  return unwrapResponse(response) || [];
}

export async function createVenueAdmin(payload) {
  const response = await apiClient.post('/venues', payload);
  return unwrapResponse(response);
}

export async function updateVenueAdmin(venueId, payload) {
  const response = await apiClient.put(`/venues/${encodeURIComponent(venueId)}`, payload);
  return unwrapResponse(response);
}

export async function getVenueCalendar(params = {}) {
  const response = await apiClient.get('/venues/calendar', { params });
  return unwrapResponse(response);
}

export async function getVenueBookingsAdmin(params = {}) {
  const response = await apiClient.get('/venues/bookings', { params });
  return unwrapResponse(response);
}

export async function createVenueBooking(payload) {
  const response = await apiClient.post('/venues/bookings', payload);
  return unwrapResponse(response);
}

export async function reviewVenueBookingAdmin(bookingId, status, note = '') {
  const response = await apiClient.patch(
    `/venues/bookings/${encodeURIComponent(bookingId)}/review`,
    { status, note }
  );
  return unwrapResponse(response);
}

// ---------- Module 2: Smart Waitlist API ----------

export async function getMyWaitlist() {
  const response = await apiClient.get('/waitlist/my');
  return unwrapResponse(response) || [];
}

export async function joinEventWaitlist(eventId, payload = {}) {
  try {
    const response = await apiClient.post(
      `/waitlist/event/${encodeURIComponent(eventId)}`,
      payload
    );
    return {
      success: true,
      entry: unwrapResponse(response),
      message: response?.data?.message || 'Joined waitlist.',
    };
  } catch (err) {
    return {
      success: false,
      message: err.message || 'Unable to join waitlist.',
    };
  }
}

export async function acceptWaitlistOffer(entryId) {
  const response = await apiClient.post(
    `/waitlist/${encodeURIComponent(entryId)}/accept`
  );
  return unwrapResponse(response);
}

export async function declineWaitlistEntry(entryId) {
  const response = await apiClient.post(
    `/waitlist/${encodeURIComponent(entryId)}/decline`
  );
  return unwrapResponse(response);
}

export async function getAdminWaitlist(params = {}) {
  const response = await apiClient.get('/waitlist/admin', { params });
  return unwrapResponse(response);
}

export async function processEventWaitlistAdmin(eventId) {
  const response = await apiClient.post(
    `/waitlist/event/${encodeURIComponent(eventId)}/process`
  );
  return unwrapResponse(response);
}

// ---------- Module 3: Personal Event Calendar & ICS API ----------

export async function getMyCalendar(params = {}) {
  const response = await apiClient.get('/calendar/my', { params });
  return unwrapResponse(response) || { items: [], conflictCount: 0 };
}

export async function downloadMyCalendarIcs(params = {}) {
  const response = await apiClient.get('/calendar/my/ics', {
    params,
    responseType: 'blob',
  });
  const blob = new Blob([response.data], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'eventify-my-calendar.ics');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadEventIcs(eventId, fileSlug = 'event') {
  const response = await apiClient.get(
    `/calendar/event/${encodeURIComponent(eventId)}/ics`,
    { responseType: 'blob' }
  );
  const blob = new Blob([response.data], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${fileSlug}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ---------- Module 4: Event Announcements API ----------

export async function getAnnouncements(params = {}) {
  const response = await apiClient.get('/announcements', { params });
  return unwrapResponse(response) || { announcements: [], totalCount: 0, unreadCount: 0 };
}

export async function createAnnouncementAdmin(payload) {
  const response = await apiClient.post('/announcements', payload);
  return unwrapResponse(response);
}

export async function updateAnnouncementAdmin(id, payload) {
  const response = await apiClient.put(`/announcements/${encodeURIComponent(id)}`, payload);
  return unwrapResponse(response);
}

export async function markAnnouncementRead(id) {
  const response = await apiClient.patch(`/announcements/${encodeURIComponent(id)}/read`);
  return unwrapResponse(response);
}

// ---------- Module 5: Event Wishlist API ----------

export async function getMyWishlist() {
  const response = await apiClient.get('/wishlist');
  return unwrapResponse(response) || [];
}

export async function addEventToWishlist(eventId, payload = {}) {
  const response = await apiClient.post(
    `/wishlist/${encodeURIComponent(eventId)}`,
    payload
  );
  return unwrapResponse(response);
}

export async function updateWishlistReminderPrefs(eventId, payload) {
  const response = await apiClient.patch(
    `/wishlist/${encodeURIComponent(eventId)}/preferences`,
    payload
  );
  return unwrapResponse(response);
}

export async function removeEventFromWishlist(eventId) {
  const response = await apiClient.delete(
    `/wishlist/${encodeURIComponent(eventId)}`
  );
  return unwrapResponse(response);
}

// ---------- Module 6: Feedback & Ratings API ----------

export async function getEventFeedbackSummary(eventId) {
  const response = await apiClient.get(
    `/feedback/event/${encodeURIComponent(eventId)}`
  );
  return unwrapResponse(response);
}

export async function checkEventFeedbackEligibility(eventId) {
  const response = await apiClient.get(
    `/feedback/event/${encodeURIComponent(eventId)}/eligibility`
  );
  return unwrapResponse(response);
}

export async function submitEventFeedback(eventId, payload) {
  const response = await apiClient.post(
    `/feedback/event/${encodeURIComponent(eventId)}`,
    payload
  );
  return unwrapResponse(response);
}

export async function getMyEligibleFeedbackEvents() {
  const response = await apiClient.get('/feedback/my-eligible');
  return unwrapResponse(response) || [];
}

export async function getAdminFeedback(params = {}) {
  const response = await apiClient.get('/feedback/admin', { params });
  return unwrapResponse(response);
}

export async function moderateFeedbackAdmin(feedbackId, payload) {
  const response = await apiClient.patch(
    `/feedback/${encodeURIComponent(feedbackId)}/moderate`,
    payload
  );
  return unwrapResponse(response);
}

// ---------- Gamification: Leaderboard & Achievement Badges API ----------

export async function getLeaderboard(params = {}) {
  const response = await apiClient.get('/gamification/leaderboard', { params });
  return unwrapResponse(response);
}

export async function getMyPointsHistory() {
  const response = await apiClient.get('/gamification/my-points');
  return unwrapResponse(response);
}

export async function updateLeaderboardPrivacy(payload) {
  const response = await apiClient.patch('/gamification/privacy', payload);
  return unwrapResponse(response);
}

export async function updateGamificationConfigAdmin(payload) {
  const response = await apiClient.patch('/gamification/config', payload);
  return unwrapResponse(response);
}

export async function awardSpecialPointsAdmin(payload) {
  const response = await apiClient.post('/gamification/points/award', payload);
  return unwrapResponse(response);
}

export async function getMyBadgesOverview() {
  const response = await apiClient.get('/gamification/badges/my');
  return unwrapResponse(response) || { earned: [], locked: [], metrics: {} };
}

export async function getAdminBadges() {
  const response = await apiClient.get('/gamification/badges/admin');
  return unwrapResponse(response) || [];
}

export async function createBadgeAdmin(payload) {
  const response = await apiClient.post('/gamification/badges', payload);
  return unwrapResponse(response);
}

export async function updateBadgeAdmin(badgeId, payload) {
  const response = await apiClient.put(
    `/gamification/badges/${encodeURIComponent(badgeId)}`,
    payload
  );
  return unwrapResponse(response);
}

export async function manuallyAwardBadgeAdmin(badgeId, payload) {
  const response = await apiClient.post(
    `/gamification/badges/${encodeURIComponent(badgeId)}/award`,
    payload
  );
  return unwrapResponse(response);
}

// ---------- Volunteer Management, Attendance & Certificates API ----------

export async function getVolunteerOpportunities(params = {}) {
  const response = await apiClient.get('/volunteers/opportunities', { params });
  return unwrapResponse(response) || [];
}

export async function createVolunteerOpportunityAdmin(payload) {
  const response = await apiClient.post('/volunteers/opportunities', payload);
  return unwrapResponse(response);
}

export async function updateVolunteerOpportunityAdmin(oppId, payload) {
  const response = await apiClient.put(
    `/volunteers/opportunities/${encodeURIComponent(oppId)}`,
    payload
  );
  return unwrapResponse(response);
}

export async function applyForVolunteerRole(oppId, payload) {
  const response = await apiClient.post(
    `/volunteers/opportunities/${encodeURIComponent(oppId)}/apply`,
    payload
  );
  return unwrapResponse(response);
}

export async function getMyVolunteerApplications() {
  const response = await apiClient.get('/volunteers/my');
  return unwrapResponse(response) || [];
}

export async function respondVolunteerShiftAssignment(appId, decision) {
  const response = await apiClient.patch(
    `/volunteers/applications/${encodeURIComponent(appId)}/respond`,
    { decision }
  );
  return unwrapResponse(response);
}

export async function getAdminVolunteerApplications(params = {}) {
  const response = await apiClient.get('/volunteers/applications', { params });
  return unwrapResponse(response);
}

export async function reviewVolunteerApplicationAdmin(appId, status, note = '') {
  const response = await apiClient.patch(
    `/volunteers/applications/${encodeURIComponent(appId)}/review`,
    { status, note }
  );
  return unwrapResponse(response);
}

export async function assignVolunteerShiftAdmin(appId, payload) {
  const response = await apiClient.patch(
    `/volunteers/applications/${encodeURIComponent(appId)}/assign`,
    payload
  );
  return unwrapResponse(response);
}

export async function checkInVolunteerRoster(appId) {
  const response = await apiClient.post(
    `/volunteers/applications/${encodeURIComponent(appId)}/check-in`
  );
  return unwrapResponse(response);
}

export async function checkOutVolunteerRoster(appId) {
  const response = await apiClient.post(
    `/volunteers/applications/${encodeURIComponent(appId)}/check-out`
  );
  return unwrapResponse(response);
}

export async function verifyVolunteerCompletionRoster(appId, payload = {}) {
  const response = await apiClient.post(
    `/volunteers/applications/${encodeURIComponent(appId)}/verify`,
    payload
  );
  return unwrapResponse(response);
}

export async function correctVolunteerRecordAdmin(appId, payload) {
  const response = await apiClient.patch(
    `/volunteers/applications/${encodeURIComponent(appId)}/correct`,
    payload
  );
  return unwrapResponse(response);
}

export async function issueVolunteerCertificateAdmin(appId, payload = {}) {
  const response = await apiClient.post(
    `/volunteers/applications/${encodeURIComponent(appId)}/certificate`,
    payload
  );
  return unwrapResponse(response);
}

export async function downloadVolunteersCsvBlob(params = {}) {
  const response = await apiClient.get('/volunteers/export', {
    params,
    responseType: 'blob',
  });
  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `eventify-volunteers-${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ---------- AI Modules API ----------

export async function askAiAssistant(query) {
  const response = await apiClient.post('/ai/assistant', { query });
  return unwrapResponse(response);
}

export async function getAiFeedbackInsights(params = {}) {
  const response = await apiClient.get('/ai/feedback-insights', { params });
  return unwrapResponse(response);
}

export async function getAiPopularityOverview(eventId = 'All') {
  const response = await apiClient.get('/ai/popularity', {
    params: { eventId },
  });
  return unwrapResponse(response);
}

export async function predictEventPopularityAdmin(eventId) {
  const response = await apiClient.post(
    `/ai/popularity/predict/${encodeURIComponent(eventId)}`
  );
  return unwrapResponse(response);
}

export async function suggestAiSchedulesAdmin(payload) {
  const response = await apiClient.post(
    '/ai/schedule-optimizer/suggest',
    payload
  );
  return unwrapResponse(response);
}

export async function applyAiScheduleSuggestionAdmin(payload) {
  const response = await apiClient.post(
    '/ai/schedule-optimizer/apply',
    payload
  );
  return unwrapResponse(response);
}

// ---------- Enterprise Admin Analytics, Bulk Ops, Audit Logs & Dept Reports ----------

export async function getAdvancedAnalyticsAdmin(params = {}) {
  const response = await apiClient.get('/admin/analytics/advanced', { params });
  return unwrapResponse(response);
}

export async function getDepartmentReportsAdmin(params = {}) {
  const response = await apiClient.get('/admin/reports/departments', { params });
  return unwrapResponse(response);
}

export async function downloadDepartmentReportsCsvBlob(params = {}) {
  const response = await apiClient.get('/admin/reports/departments/export', {
    params,
    responseType: 'blob',
  });
  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `eventify-department-reports-${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function getAuditLogsAdmin(params = {}) {
  const response = await apiClient.get('/admin/audit-logs', { params });
  return unwrapResponse(response);
}

export async function executeBulkOperationAdmin(payload) {
  const response = await apiClient.post('/admin/bulk/execute', payload);
  return unwrapResponse(response);
}

export async function getBulkJobsAdmin(limit = 15) {
  const response = await apiClient.get('/admin/bulk/jobs', {
    params: { limit },
  });
  return unwrapResponse(response) || [];
}

export async function getBulkJobByIdAdmin(jobId) {
  const response = await apiClient.get(
    `/admin/bulk/jobs/${encodeURIComponent(jobId)}`
  );
  return unwrapResponse(response);
}

export async function retryBulkJobAdmin(jobId) {
  const response = await apiClient.post(
    `/admin/bulk/jobs/${encodeURIComponent(jobId)}/retry`
  );
  return unwrapResponse(response);
}

export async function exportSelectedParticipantsCsvBlob(ids = []) {
  const response = await apiClient.post(
    '/admin/bulk/export',
    { ids },
    { responseType: 'blob' }
  );
  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `eventify-selected-participants-${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}





