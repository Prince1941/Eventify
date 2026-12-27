import { DEFAULT_REQUIRED_FIELDS } from '../data/initialData';

export const STORAGE_KEYS = {
  AUTH_USER: 'eventify_auth_user',
  AUTH_TOKEN: 'eventify_token',
  EVENTS: 'eventify_events',
  REGISTRATIONS: 'eventify_registrations',
  INITIALIZED: 'eventify_initialized',
  MIGRATED: 'eventify_mongo_migrated_v1',
};

const ACTIVE_STATUSES = new Set(['pending', 'approved']);
const VALID_STATUSES = new Set(['pending', 'approved', 'rejected', 'cancelled']);

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function normalizeEventConfig(event = {}) {
  const registrationType = ['individual', 'team', 'both'].includes(
    event.registrationType
  )
    ? event.registrationType
    : 'individual';

  const rawMin = Number(event.minTeamSize);
  const rawMax = Number(event.maxTeamSize);
  const minTeamSize =
    registrationType === 'individual'
      ? 1
      : Number.isFinite(rawMin) && rawMin >= 2
        ? rawMin
        : 2;
  const maxTeamSize =
    registrationType === 'individual'
      ? 1
      : Number.isFinite(rawMax) && rawMax >= minTeamSize
        ? rawMax
        : Math.max(minTeamSize, 4);

  return {
    ...event,
    capacity: Number(event.capacity) || 50,
    registeredCount: Math.max(0, Number(event.registeredCount) || 0),
    status: event.status || 'Open',
    registrationType,
    minTeamSize,
    maxTeamSize,
    requireTeamName:
      event.requireTeamName !== undefined
        ? Boolean(event.requireTeamName)
        : registrationType !== 'individual',
    requireTeamLeader: true,
    registrationDeadline: event.registrationDeadline || event.date || '',
    requiredFields:
      Array.isArray(event.requiredFields) && event.requiredFields.length > 0
        ? event.requiredFields
        : DEFAULT_REQUIRED_FIELDS,
    allowMultipleTeams: Boolean(event.allowMultipleTeams),
    registrationInstructions: event.registrationInstructions || '',
  };
}

export function normalizeRegistrationStatus(status) {
  const normalized = String(status || 'pending').trim().toLowerCase();
  if (normalized === 'confirmed') return 'approved';
  return VALID_STATUSES.has(normalized) ? normalized : 'pending';
}

export function isActiveRegistrationStatus(status) {
  return ACTIVE_STATUSES.has(normalizeRegistrationStatus(status));
}

export function getParticipantCount(registration) {
  if (!registration) return 0;
  if (Number.isFinite(Number(registration.participantCount)) && Number(registration.participantCount) > 0) {
    return Number(registration.participantCount);
  }
  if (registration.registrationType === 'team') {
    const membersCount = Array.isArray(registration.members)
      ? registration.members.length
      : 0;
    return 1 + membersCount;
  }
  return 1;
}

export function getAllParticipantsFromRegistration(registration) {
  if (!registration) return [];
  if (registration.registrationType === 'team') {
    const list = [];
    if (registration.teamLeader) list.push(registration.teamLeader);
    if (Array.isArray(registration.members)) {
      list.push(...registration.members);
    }
    return list;
  }
  return registration.participant ? [registration.participant] : [];
}

export function getPrimaryParticipant(registration) {
  if (!registration) {
    return {
      name: '',
      email: '',
      phone: '',
      usn: '',
      department: '',
      academicYear: '',
      college: '',
    };
  }
  if (registration.registrationType === 'team') {
    return (
      registration.teamLeader || {
        name: registration.studentName || '',
        email: registration.studentEmail || '',
        phone: '',
        usn: '',
        department: '',
        academicYear: '',
        college: '',
      }
    );
  }
  return (
    registration.participant || {
      name: registration.studentName || '',
      email: registration.studentEmail || '',
      phone: '',
      usn: '',
      department: '',
      academicYear: '',
      college: '',
    }
  );
}

/**
 * Inspect existing localStorage data without removing or mutating it.
 */
export function getLegacyStorageData() {
  const events = safeRead(STORAGE_KEYS.EVENTS, []);
  const registrations = safeRead(STORAGE_KEYS.REGISTRATIONS, []);
  return {
    events: Array.isArray(events) ? events : [],
    registrations: Array.isArray(registrations) ? registrations : [],
  };
}

export function hasUnmigratedLegacyData() {
  try {
    if (localStorage.getItem(STORAGE_KEYS.MIGRATED) === 'true') {
      return false;
    }
    const { events, registrations } = getLegacyStorageData();
    return events.length > 0 || registrations.length > 0;
  } catch {
    return false;
  }
}

export function markLegacyMigrated() {
  try {
    localStorage.setItem(STORAGE_KEYS.MIGRATED, 'true');
  } catch {
    // Ignore storage errors
  }
}

export function clearLegacyMigratedFlag() {
  try {
    localStorage.removeItem(STORAGE_KEYS.MIGRATED);
  } catch {
    // Ignore storage errors
  }
}

export function getStoredToken() {
  try {
    return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  } catch {
    return null;
  }
}

export function setStoredSession(token, user) {
  try {
    if (token) {
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
    }
    if (user) {
      localStorage.setItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
    }
  } catch {
    // Ignore storage errors
  }
}

export function getStoredUser() {
  return safeRead(STORAGE_KEYS.AUTH_USER, null);
}

export function clearStoredSession() {
  try {
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
  } catch {
    // Ignore storage errors
  }
}
