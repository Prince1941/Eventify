import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Event } from '../models/Event.js';
import { Venue } from '../models/Venue.js';
import { VenueBooking } from '../models/VenueBooking.js';
import { recordAuditLog } from './auditLogService.js';
import { notifyAllAdmins } from './notificationService.js';

// In-process per-venue+date lock so concurrent approvals/bookings serialize cleanly.
// Scaling note: Suitable for a single Node.js backend process; multi-replica clusters
// require distributed locking (e.g., Redis/Redlock or MongoDB unique slot lease collection).
const bookingLocks = new Map();

async function withVenueDateLock(key, fn) {
  const prev = bookingLocks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => current);
  bookingLocks.set(key, chained);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (bookingLocks.get(key) === chained) {
      bookingLocks.delete(key);
    }
  }
}

export function parseTimeToMinutes(rawTime) {
  const str = String(rawTime || '').trim().toUpperCase();
  const match = str.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/);
  if (!match) {
    throw new ApiError(400, `Invalid time format "${rawTime}". Use HH:MM or HH:MM AM/PM.`);
  }
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridian = match[3];

  if (minutes < 0 || minutes > 59) {
    throw new ApiError(400, `Invalid minutes in time "${rawTime}".`);
  }
  if (meridian) {
    if (hours < 1 || hours > 12) {
      throw new ApiError(400, `Invalid 12-hour time "${rawTime}".`);
    }
    if (meridian === 'PM' && hours < 12) hours += 12;
    if (meridian === 'AM' && hours === 12) hours = 0;
  } else if (hours < 0 || hours > 23) {
    throw new ApiError(400, `Invalid 24-hour time "${rawTime}".`);
  }
  return hours * 60 + minutes;
}

function normalizeStringList(input) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(',')
      : [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const clean = String(item || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

async function generateBookingCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 8; i += 1) {
    const code = `VEN-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await VenueBooking.exists({ bookingCode: code });
    if (!exists) return code;
  }
  return `VEN-${year}-${Date.now().toString().slice(-6)}`;
}

async function findOverlappingApprovedBooking({
  venueId,
  date,
  effectiveStartMinutes,
  effectiveEndMinutes,
  excludeBookingId = null,
}) {
  const query = {
    venueId,
    date,
    status: 'approved',
    effectiveStartMinutes: { $lt: effectiveEndMinutes },
    effectiveEndMinutes: { $gt: effectiveStartMinutes },
  };
  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }
  return VenueBooking.findOne(query);
}

export async function listVenues(filters = {}) {
  const query = {};
  if (filters.status && filters.status !== 'All') {
    query.status = filters.status;
  }
  if (filters.minCapacity && Number(filters.minCapacity) > 0) {
    query.capacity = { $gte: Number(filters.minCapacity) };
  }
  if (filters.search) {
    const q = String(filters.search).trim();
    query.$or = [
      { name: { $regex: q, $options: 'i' } },
      { building: { $regex: q, $options: 'i' } },
      { location: { $regex: q, $options: 'i' } },
    ];
  }

  let venues = await Venue.find(query).sort({ building: 1, name: 1 });

  if (filters.facility && filters.facility !== 'All') {
    const needle = String(filters.facility).trim().toLowerCase();
    venues = venues.filter(
      (v) =>
        (v.facilities || []).some((f) => f.toLowerCase().includes(needle)) ||
        (v.equipment || []).some((e) => e.toLowerCase().includes(needle))
    );
  }

  // Optional availability check for a requested slot
  let busyVenueIds = new Set();
  if (filters.date && filters.startTime && filters.endTime) {
    const startMin = parseTimeToMinutes(filters.startTime);
    const endMin = parseTimeToMinutes(filters.endTime);
    if (endMin > startMin) {
      const setup = Math.max(0, Number(filters.setupBufferMinutes ?? 30));
      const cleanup = Math.max(0, Number(filters.cleanupBufferMinutes ?? 30));
      const effStart = Math.max(0, startMin - setup);
      const effEnd = Math.min(1440, endMin + cleanup);

      const overlapping = await VenueBooking.find({
        date: String(filters.date).trim(),
        status: 'approved',
        effectiveStartMinutes: { $lt: effEnd },
        effectiveEndMinutes: { $gt: effStart },
      }).select('venueId');
      busyVenueIds = new Set(overlapping.map((b) => b.venueId.toString()));
    }
  }

  const enriched = venues.map((v) => ({
    ...v.toJSON(),
    isAvailable: v.status === 'active' && !busyVenueIds.has(v._id.toString()),
  }));

  if (String(filters.availableOnly) === 'true') {
    return enriched.filter((v) => v.isAvailable);
  }

  return enriched;
}

export async function createVenue(body, adminUser) {
  const name = String(body.name || '').trim();
  const building = String(body.building || '').trim();
  const capacity = Number(body.capacity);

  if (name.length < 2) {
    throw new ApiError(400, 'Venue name must be at least 2 characters.');
  }
  if (!building) {
    throw new ApiError(400, 'Building name is required.');
  }
  if (!Number.isFinite(capacity) || capacity < 1) {
    throw new ApiError(400, 'Venue capacity must be at least 1.');
  }

  const venue = await Venue.create({
    name,
    building,
    location: String(body.location || '').trim(),
    capacity,
    equipment: normalizeStringList(body.equipment),
    facilities: normalizeStringList(body.facilities),
    status: ['active', 'inactive', 'maintenance'].includes(body.status)
      ? body.status
      : 'active',
    notes: String(body.notes || '').trim(),
    createdBy: adminUser?._id || null,
  });

  return venue;
}

export async function updateVenue(venueId, body) {
  if (!mongoose.Types.ObjectId.isValid(venueId)) {
    throw new ApiError(400, 'Invalid venue ID.');
  }
  const venue = await Venue.findById(venueId);
  if (!venue) {
    throw new ApiError(404, 'Venue not found.');
  }

  if (body.name !== undefined) {
    const clean = String(body.name).trim();
    if (clean.length < 2) throw new ApiError(400, 'Venue name is too short.');
    venue.name = clean;
  }
  if (body.building !== undefined) {
    const clean = String(body.building).trim();
    if (!clean) throw new ApiError(400, 'Building name cannot be empty.');
    venue.building = clean;
  }
  if (body.location !== undefined) {
    venue.location = String(body.location).trim();
  }
  if (body.capacity !== undefined) {
    const cap = Number(body.capacity);
    if (!Number.isFinite(cap) || cap < 1) {
      throw new ApiError(400, 'Capacity must be a positive number.');
    }
    venue.capacity = cap;
  }
  if (body.equipment !== undefined) {
    venue.equipment = normalizeStringList(body.equipment);
  }
  if (body.facilities !== undefined) {
    venue.facilities = normalizeStringList(body.facilities);
  }
  if (
    body.status !== undefined &&
    ['active', 'inactive', 'maintenance'].includes(body.status)
  ) {
    venue.status = body.status;
  }
  if (body.notes !== undefined) {
    venue.notes = String(body.notes).trim();
  }

  await venue.save();
  return venue;
}

export async function getVenueAvailabilityCalendar({ venueId, startDate, endDate }) {
  const query = {
    status: { $in: ['approved', 'pending'] },
  };
  if (venueId && venueId !== 'All') {
    if (!mongoose.Types.ObjectId.isValid(venueId)) {
      throw new ApiError(400, 'Invalid venue ID.');
    }
    query.venueId = venueId;
  }
  if (startDate || endDate) {
    query.date = {};
    if (startDate) query.date.$gte = String(startDate).trim();
    if (endDate) query.date.$lte = String(endDate).trim();
  }

  const [venues, bookings] = await Promise.all([
    Venue.find(venueId && venueId !== 'All' ? { _id: venueId } : {}).sort({
      building: 1,
      name: 1,
    }),
    VenueBooking.find(query)
      .populate('venueId', 'name building capacity status')
      .populate('eventId', 'title category status date time')
      .sort({ date: 1, startMinutes: 1 }),
  ]);

  return { venues, bookings };
}

export async function createVenueBooking(body, actorUser) {
  const { venueId } = body;
  if (!mongoose.Types.ObjectId.isValid(venueId)) {
    throw new ApiError(400, 'Valid venueId is required.');
  }

  const venue = await Venue.findById(venueId);
  if (!venue) {
    throw new ApiError(404, 'Selected venue not found.');
  }
  if (venue.status !== 'active') {
    throw new ApiError(
      400,
      `Venue "${venue.name}" is currently "${venue.status}" and unavailable for booking.`
    );
  }

  const date = String(body.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new ApiError(400, 'Valid booking date (YYYY-MM-DD) is required.');
  }

  const startTime = String(body.startTime || '').trim();
  const endTime = String(body.endTime || '').trim();
  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);
  if (endMinutes <= startMinutes) {
    throw new ApiError(400, 'End time must be after start time.');
  }

  const setupBufferMinutes = Math.max(
    0,
    Math.min(240, Number(body.setupBufferMinutes ?? 30))
  );
  const cleanupBufferMinutes = Math.max(
    0,
    Math.min(240, Number(body.cleanupBufferMinutes ?? 30))
  );
  const effectiveStartMinutes = Math.max(0, startMinutes - setupBufferMinutes);
  const effectiveEndMinutes = Math.min(1440, endMinutes + cleanupBufferMinutes);

  const expectedParticipants = Number(body.expectedParticipants);
  if (!Number.isFinite(expectedParticipants) || expectedParticipants < 1) {
    throw new ApiError(400, 'Expected participants must be at least 1.');
  }
  if (expectedParticipants > venue.capacity) {
    throw new ApiError(
      400,
      `Venue capacity exceeded: "${venue.name}" seats ${venue.capacity}, but ${expectedParticipants} participants requested.`
    );
  }

  let linkedEvent = null;
  if (body.eventId) {
    if (mongoose.Types.ObjectId.isValid(body.eventId)) {
      linkedEvent = await Event.findById(body.eventId);
    }
    if (!linkedEvent) {
      throw new ApiError(404, 'Linked event not found.');
    }
    if (linkedEvent.capacity > venue.capacity) {
      throw new ApiError(
        400,
        `Venue capacity (${venue.capacity}) is smaller than the event capacity (${linkedEvent.capacity}).`
      );
    }
  }

  const eventTitle =
    String(body.eventTitle || linkedEvent?.title || '').trim();
  if (!eventTitle) {
    throw new ApiError(400, 'Event or booking title is required.');
  }

  const autoApprove = Boolean(body.autoApprove) && actorUser.role === 'admin';
  const lockKey = `${venue._id.toString()}:${date}`;

  return withVenueDateLock(lockKey, async () => {
    const conflict = await findOverlappingApprovedBooking({
      venueId: venue._id,
      date,
      effectiveStartMinutes,
      effectiveEndMinutes,
    });

    if (conflict) {
      throw new ApiError(
        409,
        `Venue booking conflict: "${venue.name}" is already booked on ${date} from ${conflict.startTime} to ${conflict.endTime} (including setup/cleanup buffers).`
      );
    }

    const bookingCode = await generateBookingCode();
    const initialStatus = autoApprove ? 'approved' : 'pending';

    const booking = await VenueBooking.create({
      bookingCode,
      venueId: venue._id,
      eventId: linkedEvent?._id || null,
      eventTitle,
      requestedBy: actorUser._id,
      requestedByName: actorUser.name,
      date,
      startTime,
      endTime,
      startMinutes,
      endMinutes,
      setupBufferMinutes,
      cleanupBufferMinutes,
      effectiveStartMinutes,
      effectiveEndMinutes,
      expectedParticipants,
      purpose: String(body.purpose || '').trim(),
      status: initialStatus,
      reviewedBy: autoApprove ? actorUser._id : null,
      reviewedAt: autoApprove ? new Date() : null,
      reviewNote: autoApprove ? 'Auto-approved by Admin on creation' : '',
      history: [
        {
          action: autoApprove ? 'created_and_approved' : 'requested',
          actorId: actorUser._id,
          actorName: actorUser.name,
          note: `Slot ${startTime}–${endTime} (buffers: ${setupBufferMinutes}m/${cleanupBufferMinutes}m)`,
        },
      ],
    });

    if (autoApprove && linkedEvent && body.skipEventMutation !== true) {
      linkedEvent.venueId = venue._id;
      linkedEvent.venue = `${venue.name} (${venue.building})`;
      await linkedEvent.save();
    }

    await booking.populate('venueId', 'name building capacity status');
    await booking.populate('eventId', 'title date time status');
    await recordAuditLog({
      actor: actorUser,
      actionType: 'VENUE_BOOKED',
      targetType: 'venue_booking',
      targetId: booking._id.toString(),
      outcome: 'success',
      after: { bookingCode: booking.bookingCode, date: booking.date, startTime: booking.startTime, endTime: booking.endTime, status: booking.status },
    });
    return booking;
  });
}

export async function listVenueBookings(filters = {}) {
  const query = {};
  if (filters.venueId && filters.venueId !== 'All') {
    query.venueId = filters.venueId;
  }
  if (filters.status && filters.status !== 'All') {
    query.status = filters.status;
  }
  if (filters.date) {
    query.date = String(filters.date).trim();
  }

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 20));
  const skip = (page - 1) * limit;

  const [bookings, totalCount] = await Promise.all([
    VenueBooking.find(query)
      .populate('venueId', 'name building location capacity status')
      .populate('eventId', 'title date time status capacity')
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    VenueBooking.countDocuments(query),
  ]);

  return {
    bookings,
    totalCount,
    page,
    totalPages: Math.max(1, Math.ceil(totalCount / limit)),
  };
}

export async function reviewVenueBooking(bookingId, decision, note, adminUser) {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new ApiError(400, 'Invalid booking ID.');
  }

  const normalized = String(decision || '').trim().toLowerCase();
  if (!['approved', 'rejected', 'cancelled'].includes(normalized)) {
    throw new ApiError(400, 'Status must be approved, rejected, or cancelled.');
  }

  const existing = await VenueBooking.findById(bookingId);
  if (!existing) {
    throw new ApiError(404, 'Venue booking request not found.');
  }

  const lockKey = `${existing.venueId.toString()}:${existing.date}`;

  return withVenueDateLock(lockKey, async () => {
    const booking = await VenueBooking.findById(bookingId);
    const venue = await Venue.findById(booking.venueId);

    if (normalized === 'approved') {
      if (!venue || venue.status !== 'active') {
        throw new ApiError(400, 'Cannot approve: venue is inactive or missing.');
      }
      if (booking.expectedParticipants > venue.capacity) {
        throw new ApiError(
          400,
          `Cannot approve: expected ${booking.expectedParticipants} exceeds venue capacity (${venue.capacity}).`
        );
      }
      const conflict = await findOverlappingApprovedBooking({
        venueId: booking.venueId,
        date: booking.date,
        effectiveStartMinutes: booking.effectiveStartMinutes,
        effectiveEndMinutes: booking.effectiveEndMinutes,
        excludeBookingId: booking._id,
      });
      if (conflict) {
        throw new ApiError(
          409,
          `Availability re-check failed: "${conflict.bookingCode}" (${conflict.startTime}–${conflict.endTime}) overlaps this slot.`
        );
      }
    }

    const prevStatus = booking.status;
    booking.status = normalized;
    booking.reviewedBy = adminUser._id;
    booking.reviewedAt = new Date();
    booking.reviewNote = String(note || '').trim();
    booking.history.push({
      action: normalized,
      actorId: adminUser._id,
      actorName: adminUser.name,
      note: booking.reviewNote || `Marked as ${normalized}`,
    });

    await booking.save();

    if (normalized === 'approved' && booking.eventId && venue) {
      await Event.findByIdAndUpdate(booking.eventId, {
        venueId: venue._id,
        venue: `${venue.name} (${venue.building})`,
      });
    }

    await booking.populate('venueId', 'name building location capacity status');
    await booking.populate('eventId', 'title date time status');
    await recordAuditLog({
      actor: adminUser,
      actionType: 'VENUE_BOOKING_REVIEWED',
      targetType: 'venue_booking',
      targetId: booking._id.toString(),
      outcome: 'success',
      reason: booking.reviewNote,
      before: { status: prevStatus },
      after: { status: booking.status, bookingCode: booking.bookingCode },
    });
    return booking;
  });
}

/**
 * Sync linked venue bookings when an event is rescheduled or cancelled.
 */
export async function syncVenueBookingsForEvent(eventDoc, { cancelled = false, rescheduled = false } = {}) {
  if (!eventDoc?._id) return;
  const linked = await VenueBooking.find({
    eventId: eventDoc._id,
    status: { $in: ['pending', 'approved'] },
  });

  if (linked.length === 0) return;

  for (const booking of linked) {
    if (cancelled || eventDoc.status === 'Cancelled') {
      booking.status = 'cancelled';
      booking.reviewNote = 'Automatically cancelled because linked event was cancelled.';
      booking.history.push({
        action: 'event_cancelled',
        note: booking.reviewNote,
      });
      await booking.save();
      continue;
    }

    if (rescheduled) {
      const duration = Math.max(30, booking.endMinutes - booking.startMinutes);
      let nextStart = booking.startMinutes;
      try {
        nextStart = parseTimeToMinutes(eventDoc.time);
      } catch {
        // Keep previous start minutes if custom text
      }
      const nextEnd = Math.min(1440, nextStart + duration);
      const effStart = Math.max(0, nextStart - booking.setupBufferMinutes);
      const effEnd = Math.min(1440, nextEnd + booking.cleanupBufferMinutes);

      const conflict = await findOverlappingApprovedBooking({
        venueId: booking.venueId,
        date: eventDoc.date,
        effectiveStartMinutes: effStart,
        effectiveEndMinutes: effEnd,
        excludeBookingId: booking._id,
      });

      booking.date = eventDoc.date;
      booking.startMinutes = nextStart;
      booking.endMinutes = nextEnd;
      booking.effectiveStartMinutes = effStart;
      booking.effectiveEndMinutes = effEnd;
      booking.startTime = eventDoc.time;

      if (conflict && booking.status === 'approved') {
        booking.status = 'pending';
        booking.reviewNote = `Reschedule conflict with ${conflict.bookingCode}; requires re-approval.`;
        booking.history.push({
          action: 'reschedule_conflict',
          note: booking.reviewNote,
        });
        await notifyAllAdmins({
          type: 'venue',
          category: 'venue',
          title: `Venue Conflict After Rescheduling (${eventDoc.title})`,
          message: `Rescheduling "${eventDoc.title}" to ${eventDoc.date} ${eventDoc.time} conflicts with booking ${conflict.bookingCode}.`,
          actionUrl: '/admin/venues',
          actionLabel: 'Resolve Venue Conflict',
          relatedEventId: eventDoc._id,
          isCritical: true,
          sendEmail: false,
        });
      } else {
        booking.history.push({
          action: 'event_rescheduled',
          note: `Moved to ${eventDoc.date} ${eventDoc.time}`,
        });
      }
      await booking.save();
    }
  }
}
