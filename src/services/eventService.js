import { CATEGORY_IMAGES } from '../data/initialData';
import {
  addActivity,
  cancelRegistration,
  deleteEvent as deleteEventFromStorage,
  getEvents,
  getRegistrations,
  getUserRegistrations,
  registerForEvent,
  saveEvents,
} from './storage';

export const EVENT_CATEGORIES = [
  'Technical',
  'Cultural',
  'Workshop',
  'Sports',
  'Seminar',
];

function normalizeEvent(event) {
  const category = event.category || 'Technical';
  return {
    id: event.id,
    title: event.title || '',
    description: event.description || '',
    category,
    date: event.date || '',
    time: event.time || '',
    venue: event.venue || '',
    organizer: event.organizer || '',
    capacity: Number(event.capacity) || 0,
    image:
      (event.image || '').trim() ||
      CATEGORY_IMAGES[category] ||
      CATEGORY_IMAGES.Technical,
    createdAt: event.createdAt || event.date || new Date().toISOString(),
    registeredCount: Number(event.registeredCount) || 0,
    status: event.status || 'Upcoming',
  };
}

function generateUniqueEventId(existingEvents) {
  const existingIds = new Set(existingEvents.map((evt) => evt.id));
  let candidate = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  while (existingIds.has(candidate)) {
    candidate = `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return candidate;
}

/**
 * Retrieve all events normalized to the Eventify event schema.
 */
export function getAllEvents() {
  return getEvents().map(normalizeEvent);
}

/**
 * Find a single event by its unique ID.
 */
export function getEventById(eventId) {
  return getAllEvents().find((event) => event.id === eventId) || null;
}

/**
 * Create a new event and persist it to localStorage.
 */
export function createEvent(eventData) {
  const events = getAllEvents();
  const capacity = Number(eventData.capacity);

  if (!Number.isFinite(capacity) || capacity < 1) {
    return {
      success: false,
      message: 'Registration capacity must be at least 1.',
    };
  }

  const newEvent = normalizeEvent({
    id: generateUniqueEventId(events),
    title: eventData.title.trim(),
    description: eventData.description.trim(),
    category: eventData.category,
    date: eventData.date,
    time: eventData.time.trim(),
    venue: eventData.venue.trim(),
    organizer: eventData.organizer.trim(),
    capacity,
    image: (eventData.image || '').trim(),
    createdAt: new Date().toISOString(),
    registeredCount: 0,
    status: 'Upcoming',
  });

  const updatedEvents = [newEvent, ...events];
  saveEvents(updatedEvents);
  addActivity(`New event created: ${newEvent.title}`, 'event');

  return {
    success: true,
    event: newEvent,
    events: updatedEvents,
  };
}

/**
 * Update an existing event by ID and persist changes to localStorage.
 */
export function updateEvent(eventId, updates) {
  const events = getAllEvents();
  const existing = events.find((event) => event.id === eventId);

  if (!existing) {
    return {
      success: false,
      message: 'Event not found.',
    };
  }

  const capacity = Number(updates.capacity);
  if (!Number.isFinite(capacity) || capacity < 1) {
    return {
      success: false,
      message: 'Registration capacity must be at least 1.',
    };
  }

  if (capacity < existing.registeredCount) {
    return {
      success: false,
      message: `Capacity cannot be less than current registrations (${existing.registeredCount}).`,
    };
  }

  const updatedEvent = normalizeEvent({
    ...existing,
    title: updates.title.trim(),
    description: updates.description.trim(),
    category: updates.category,
    date: updates.date,
    time: updates.time.trim(),
    venue: updates.venue.trim(),
    organizer: updates.organizer.trim(),
    capacity,
    image: (updates.image || '').trim(),
  });

  const updatedEvents = events.map((event) =>
    event.id === eventId ? updatedEvent : event
  );
  saveEvents(updatedEvents);
  addActivity(`Event updated: ${updatedEvent.title}`, 'update');

  return {
    success: true,
    event: updatedEvent,
    events: updatedEvents,
  };
}

/**
 * Return registration counts for an event from both registration records and event occupancy.
 */
export function getEventRegistrationSummary(eventId) {
  const event = getEventById(eventId);
  const trackedRecords = getRegistrations().filter(
    (reg) => reg.eventId === eventId
  );
  const trackedCount = trackedRecords.length;
  const recordedOccupancy = event?.registeredCount || 0;

  return {
    trackedCount,
    recordedOccupancy,
    totalCount: Math.max(trackedCount, recordedOccupancy),
  };
}

/**
 * Delete an event by ID.
 * Prevents deletion when registrations exist unless force=true is explicitly passed.
 */
export function removeEvent(eventId, { force = false } = {}) {
  const existing = getEventById(eventId);
  if (!existing) {
    return {
      success: false,
      message: 'Event not found.',
    };
  }

  const { totalCount } = getEventRegistrationSummary(eventId);
  if (totalCount > 0 && !force) {
    return {
      success: false,
      blocked: true,
      registrationCount: totalCount,
      message: `Cannot delete "${existing.title}" because ${totalCount} registration(s) already exist.`,
    };
  }

  const remainingEvents = deleteEventFromStorage(eventId).map(normalizeEvent);
  return {
    success: true,
    events: remainingEvents,
  };
}

/**
 * Calculate available seats for an event.
 */
export function getAvailableSeats(event) {
  if (!event) return 0;
  const capacity = Number(event.capacity) || 0;
  const active = Number(event.registeredCount) || 0;
  return Math.max(0, capacity - active);
}

/**
 * Check whether a student has an active registration for the given event.
 */
export function getStudentEventRegistration(eventId, studentEmail) {
  if (!eventId || !studentEmail) return null;
  return (
    getUserRegistrations(studentEmail).find((reg) => reg.eventId === eventId) ||
    null
  );
}

/**
 * Register a logged-in student for an event, enforcing role, status, capacity, and duplicate rules.
 */
export function registerStudentForEvent(eventId, user) {
  if (!user || user.role !== 'student') {
    return {
      success: false,
      message: 'Only student accounts can register for events.',
    };
  }

  return registerForEvent(eventId, user);
}

/**
 * Cancel an active student registration for an event.
 */
export function cancelStudentRegistration(eventId, user) {
  if (!user || user.role !== 'student') {
    return {
      success: false,
      message: 'Only student accounts can cancel student registrations.',
    };
  }

  return cancelRegistration(eventId, user.email);
}
