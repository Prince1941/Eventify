import {
  CATEGORY_IMAGES,
  INITIAL_ACTIVITIES,
  INITIAL_EVENTS,
  INITIAL_REGISTRATIONS,
} from '../data/initialData';

const STORAGE_KEYS = {
  AUTH_USER: 'eventify_auth_user',
  EVENTS: 'eventify_events',
  REGISTRATIONS: 'eventify_registrations',
  ACTIVITIES: 'eventify_activities',
  INITIALIZED: 'eventify_initialized',
};

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.error(`Failed to read "${key}" from localStorage:`, error);
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Failed to write "${key}" to localStorage:`, error);
  }
}

function withResolvedImage(event) {
  return {
    ...event,
    image:
      event.image ||
      CATEGORY_IMAGES[event.category] ||
      CATEGORY_IMAGES.Technical,
  };
}

// Seed initial events, registrations, and activity once on first app launch
export function initializeStorage() {
  const isInitialized = localStorage.getItem(STORAGE_KEYS.INITIALIZED);
  if (!isInitialized) {
    safeWrite(STORAGE_KEYS.EVENTS, INITIAL_EVENTS);
    safeWrite(STORAGE_KEYS.REGISTRATIONS, INITIAL_REGISTRATIONS);
    safeWrite(STORAGE_KEYS.ACTIVITIES, INITIAL_ACTIVITIES);
    localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
  }
}

// Authentication storage helpers
export function getStoredUser() {
  return safeRead(STORAGE_KEYS.AUTH_USER, null);
}

export function setStoredUser(user) {
  safeWrite(STORAGE_KEYS.AUTH_USER, user);
}

export function clearStoredUser() {
  localStorage.removeItem(STORAGE_KEYS.AUTH_USER);
}

// Activity log helpers
export function getActivities() {
  initializeStorage();
  return safeRead(STORAGE_KEYS.ACTIVITIES, INITIAL_ACTIVITIES);
}

export function addActivity(message, type = 'info') {
  const activities = getActivities();
  const next = {
    id: `act-${Date.now()}`,
    type,
    message,
    timeLabel: 'Just now',
  };
  safeWrite(STORAGE_KEYS.ACTIVITIES, [next, ...activities].slice(0, 12));
  return next;
}

// Event CRUD helpers
export function getEvents() {
  initializeStorage();
  const events = safeRead(STORAGE_KEYS.EVENTS, INITIAL_EVENTS);
  return events.map(withResolvedImage);
}

export function saveEvents(events) {
  safeWrite(STORAGE_KEYS.EVENTS, events);
}

export function addEvent(newEvent) {
  const events = getEvents();
  const created = withResolvedImage({
    ...newEvent,
    id: `evt-${Date.now()}`,
    registeredCount: Number(newEvent.registeredCount) || 0,
    capacity: Number(newEvent.capacity) || 50,
    status: newEvent.status || 'Upcoming',
  });
  const updated = [created, ...events];
  saveEvents(updated);
  addActivity(`New event created: ${created.title}`, 'event');
  return created;
}

export function updateEvent(eventId, updates) {
  const events = getEvents();
  let updatedItem = null;

  const nextEvents = events.map((event) => {
    if (event.id !== eventId) return event;
    updatedItem = withResolvedImage({
      ...event,
      ...updates,
      capacity: Number(updates.capacity) || event.capacity,
    });
    return updatedItem;
  });

  saveEvents(nextEvents);
  if (updatedItem) {
    addActivity(`Event updated: ${updatedItem.title}`, 'update');
  }
  return updatedItem;
}

export function deleteEvent(eventId) {
  const events = getEvents();
  const target = events.find((event) => event.id === eventId);
  const remainingEvents = events.filter((event) => event.id !== eventId);
  saveEvents(remainingEvents);

  const registrations = getRegistrations().filter(
    (reg) => reg.eventId !== eventId
  );
  safeWrite(STORAGE_KEYS.REGISTRATIONS, registrations);

  if (target) {
    addActivity(`Event deleted: ${target.title}`, 'delete');
  }
  return remainingEvents;
}

// Student registration helpers
export function getRegistrations() {
  initializeStorage();
  return safeRead(STORAGE_KEYS.REGISTRATIONS, []);
}

export function getUserRegistrations(userEmail) {
  if (!userEmail) return [];
  const normalized = userEmail.trim().toLowerCase();
  return getRegistrations().filter(
    (reg) =>
      reg.status !== 'Cancelled' &&
      (reg.studentEmail || reg.userEmail || '').toLowerCase() === normalized
  );
}

export function registerForEvent(eventId, studentOrEmail) {
  const isObject =
    studentOrEmail !== null && typeof studentOrEmail === 'object';
  const studentEmail = (
    isObject ? studentOrEmail.email : studentOrEmail || ''
  ).trim();
  const normalizedEmail = studentEmail.toLowerCase();

  if (!normalizedEmail) {
    return { success: false, message: 'Student email is required.' };
  }

  const registrations = getRegistrations();
  const alreadyRegistered = registrations.some(
    (reg) =>
      reg.eventId === eventId &&
      reg.status !== 'Cancelled' &&
      (reg.studentEmail || reg.userEmail || '').toLowerCase() ===
        normalizedEmail
  );

  if (alreadyRegistered) {
    return {
      success: false,
      message: 'You are already registered for this event.',
    };
  }

  const events = getEvents();
  const targetEvent = events.find((event) => event.id === eventId);
  if (!targetEvent) {
    return { success: false, message: 'Event not found.' };
  }

  if (
    targetEvent.status === 'Closed' ||
    targetEvent.status === 'Cancelled' ||
    targetEvent.status === 'Completed'
  ) {
    return {
      success: false,
      message: 'Registration is currently closed for this event.',
    };
  }

  if ((Number(targetEvent.registeredCount) || 0) >= (Number(targetEvent.capacity) || 0)) {
    return { success: false, message: 'This event has reached full capacity.' };
  }

  const newRegistration = {
    id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    eventId,
    studentId: isObject ? studentOrEmail.id || null : null,
    studentName: isObject ? studentOrEmail.name || studentEmail : studentEmail,
    studentEmail,
    userEmail: studentEmail,
    registeredAt: new Date().toISOString(),
  };

  safeWrite(STORAGE_KEYS.REGISTRATIONS, [...registrations, newRegistration]);

  const updatedEvents = events.map((event) =>
    event.id === eventId
      ? { ...event, registeredCount: (Number(event.registeredCount) || 0) + 1 }
      : event
  );
  saveEvents(updatedEvents);
  addActivity(`Registered for ${targetEvent.title}`, 'registration');

  return { success: true, registration: newRegistration, event: targetEvent };
}

export function cancelRegistration(eventId, userEmail) {
  const normalizedEmail = (userEmail || '').trim().toLowerCase();
  const registrations = getRegistrations();
  const exists = registrations.some(
    (reg) =>
      reg.eventId === eventId &&
      reg.status !== 'Cancelled' &&
      (reg.studentEmail || reg.userEmail || '').toLowerCase() ===
        normalizedEmail
  );

  if (!exists) {
    return { success: false, message: 'Registration not found.' };
  }

  const remaining = registrations.filter(
    (reg) =>
      !(
        reg.eventId === eventId &&
        (reg.studentEmail || reg.userEmail || '').toLowerCase() ===
          normalizedEmail
      )
  );
  safeWrite(STORAGE_KEYS.REGISTRATIONS, remaining);

  const events = getEvents();
  const targetEvent = events.find((event) => event.id === eventId);
  const updatedEvents = events.map((event) =>
    event.id === eventId
      ? {
          ...event,
          registeredCount: Math.max(0, (Number(event.registeredCount) || 0) - 1),
        }
      : event
  );
  saveEvents(updatedEvents);

  if (targetEvent) {
    addActivity(`Cancelled registration for ${targetEvent.title}`, 'cancel');
  }

  return { success: true, event: targetEvent };
}

export function resetDemoData() {
  safeWrite(STORAGE_KEYS.EVENTS, INITIAL_EVENTS);
  safeWrite(STORAGE_KEYS.REGISTRATIONS, INITIAL_REGISTRATIONS);
  safeWrite(STORAGE_KEYS.ACTIVITIES, INITIAL_ACTIVITIES);
  localStorage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
}
