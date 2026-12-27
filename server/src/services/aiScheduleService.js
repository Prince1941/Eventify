import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Event } from '../models/Event.js';
import { Venue } from '../models/Venue.js';
import { VenueBooking } from '../models/VenueBooking.js';
import { consumeAiQuota, invokeStructuredAi } from './aiProviderService.js';
import { findEventByIdOrLegacy } from './eventService.js';
import { createVenueBooking, parseTimeToMinutes } from './venueService.js';

function formatMinutesTo24h(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function addDaysIso(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && aEnd > bStart;
}

function evaluateDateConflicts({
  date,
  venues,
  bookingsOnDate,
  eventsOnDate,
  expectedParticipants,
  durationMinutes,
  setupBufferMinutes,
  cleanupBufferMinutes,
  organizerName,
  requiredFacilities,
  excludeEventId,
}) {
  const slots = [];
  const conflicts = [];

  // Map existing events on this date by same-organizer to check organizer availability
  const organizerEvents = organizerName
    ? eventsOnDate.filter(
        (ev) =>
          (!excludeEventId || ev._id.toString() !== excludeEventId.toString()) &&
          ev.status !== 'Cancelled' &&
          String(ev.organizer || '').trim().toLowerCase() ===
            organizerName.trim().toLowerCase()
      )
    : [];

  // Detect any confirmed booking conflicts or overlapping same-venue events
  for (const b of bookingsOnDate) {
    conflicts.push({
      source: 'confirmed_booking',
      bookingCode: b.bookingCode,
      venueName: b.venueId?.name || 'Venue',
      date: b.date,
      timeWindow: `${b.startTime} - ${b.endTime}`,
      effectiveWindow: `${formatMinutesTo24h(b.effectiveStartMinutes)} - ${formatMinutesTo24h(b.effectiveEndMinutes)}`,
      title: b.eventTitle,
    });
  }

  for (const ev of eventsOnDate) {
    if (excludeEventId && ev._id.toString() === excludeEventId.toString()) continue;
    if (ev.status === 'Cancelled') continue;
    conflicts.push({
      source: 'scheduled_event',
      venueName: ev.venue,
      date: ev.date,
      timeWindow: ev.time,
      title: ev.title,
      organizer: ev.organizer,
    });
  }

  // Evaluate candidate windows from 08:30 to 19:00 every 60 minutes
  const maxStart = Math.min(19 * 60, 21 * 60 - durationMinutes);
  for (const venue of venues) {
    if (venue.status !== 'active') continue;
    if (venue.capacity < expectedParticipants) continue;

    if (requiredFacilities.length > 0) {
      const hay = [...(venue.facilities || []), ...(venue.equipment || [])]
        .join(' ')
        .toLowerCase();
      const missingFacility = requiredFacilities.some(
        (f) => !hay.includes(f.toLowerCase())
      );
      if (missingFacility) continue;
    }

    const venueBookings = bookingsOnDate.filter(
      (b) => (b.venueId?._id || b.venueId)?.toString() === venue._id.toString()
    );
    const venueNamedEvents = eventsOnDate.filter((ev) => {
      if (excludeEventId && ev._id.toString() === excludeEventId.toString()) {
        return false;
      }
      if (ev.status === 'Cancelled') return false;
      if (ev.venueId && ev.venueId.toString() === venue._id.toString()) return true;
      return String(ev.venue || '')
        .toLowerCase()
        .includes(venue.name.toLowerCase());
    });

    for (let startMin = 9 * 60; startMin <= maxStart; startMin += 60) {
      const endMin = startMin + durationMinutes;
      const effStart = Math.max(0, startMin - setupBufferMinutes);
      const effEnd = Math.min(1440, endMin + cleanupBufferMinutes);

      // 1. Check against confirmed VenueBookings (respecting setup & cleanup buffers)
      const hitsBooking = venueBookings.some((b) =>
        rangesOverlap(
          effStart,
          effEnd,
          b.effectiveStartMinutes,
          b.effectiveEndMinutes
        )
      );
      if (hitsBooking) continue;

      // 2. Check against other unbooked events naming this venue around that time
      const hitsEvent = venueNamedEvents.some((ev) => {
        try {
          const evStart = parseTimeToMinutes(ev.time);
          const evEffStart = Math.max(0, evStart - setupBufferMinutes);
          const evEffEnd = Math.min(1440, evStart + 120 + cleanupBufferMinutes);
          return rangesOverlap(effStart, effEnd, evEffStart, evEffEnd);
        } catch {
          return false;
        }
      });
      if (hitsEvent) continue;

      // 3. Check organizer availability
      let organizerConflict = false;
      for (const oe of organizerEvents) {
        try {
          const oeStart = parseTimeToMinutes(oe.time);
          if (rangesOverlap(startMin, endMin, oeStart, oeStart + 120)) {
            organizerConflict = true;
            break;
          }
        } catch {
          // ignore unparseable legacy time string
        }
      }

      // Rank fit score: tight capacity fit (avoid putting 30 people in a 500-seat hall if 60-seat room fits)
      const fitRatio = expectedParticipants / Math.max(1, venue.capacity);
      let score = 60 + Math.round(fitRatio * 30);
      if (!organizerConflict) score += 10;
      else score -= 35;

      const startStr = formatMinutesTo24h(startMin);
      const endStr = formatMinutesTo24h(endMin);

      slots.push({
        slotKey: `${venue._id.toString()}::${date}::${startStr}::${endStr}`,
        venueId: venue._id.toString(),
        venueName: venue.name,
        building: venue.building,
        venueCapacity: venue.capacity,
        date,
        startTime: startStr,
        endTime: endStr,
        setupBufferMinutes,
        cleanupBufferMinutes,
        organizerAvailable: !organizerConflict,
        score: Math.max(1, Math.min(100, score)),
        isSuggestionOnly: true,
        explanation: `${venue.name} (${venue.building}, seats ${venue.capacity}) is conflict-free on ${date} ${startStr}–${endStr} including ${setupBufferMinutes}m setup / ${cleanupBufferMinutes}m cleanup buffers${organizerConflict ? ' (warning: organizer has another event overlapping this hour)' : ''}.`,
      });
    }
  }

  slots.sort((a, b) => b.score - a.score);
  return { slots, conflicts };
}

export async function generateScheduleRecommendations(body = {}, adminUser) {
  await consumeAiQuota(adminUser._id, 'schedule_optimizer');

  let linkedEvent = null;
  if (body.eventId) {
    linkedEvent = await findEventByIdOrLegacy(body.eventId);
    if (!linkedEvent) {
      throw new ApiError(404, 'Selected event not found.');
    }
  }

  const targetDate = String(
    body.targetDate || body.date || linkedEvent?.date || ''
  ).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    throw new ApiError(400, 'Valid targetDate (YYYY-MM-DD) is required.');
  }

  const durationMinutes = Math.max(
    30,
    Math.min(600, Number(body.durationMinutes) || 120)
  );
  const setupBufferMinutes = Math.max(
    0,
    Math.min(180, Number(body.setupBufferMinutes ?? 30))
  );
  const cleanupBufferMinutes = Math.max(
    0,
    Math.min(180, Number(body.cleanupBufferMinutes ?? 30))
  );
  const expectedParticipants = Math.max(
    1,
    Number(body.expectedParticipants || linkedEvent?.capacity || 50)
  );
  const organizerName = String(
    body.organizerName || linkedEvent?.organizer || ''
  ).trim();
  const requiredFacilities = Array.isArray(body.requiredFacilities)
    ? body.requiredFacilities.map((s) => String(s || '').trim()).filter(Boolean)
    : typeof body.requiredFacilities === 'string'
      ? body.requiredFacilities
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  const altDates = [addDaysIso(targetDate, 1), addDaysIso(targetDate, 2)];
  const allDates = [targetDate, ...altDates];

  const [venues, bookings, events] = await Promise.all([
    Venue.find({ status: 'active' }).sort({ capacity: 1 }),
    VenueBooking.find({
      date: { $in: allDates },
      status: 'approved',
    }).populate('venueId', 'name building capacity'),
    Event.find({
      date: { $in: allDates },
      status: { $ne: 'Cancelled' },
    }).select('title date time venue venueId organizer capacity status'),
  ]);

  const primaryEval = evaluateDateConflicts({
    date: targetDate,
    venues,
    bookingsOnDate: bookings.filter((b) => b.date === targetDate),
    eventsOnDate: events.filter((e) => e.date === targetDate),
    expectedParticipants,
    durationMinutes,
    setupBufferMinutes,
    cleanupBufferMinutes,
    organizerName,
    requiredFacilities,
    excludeEventId: linkedEvent?._id || null,
  });

  const alternativeSchedules = [];
  for (const altDate of altDates) {
    const altEval = evaluateDateConflicts({
      date: altDate,
      venues,
      bookingsOnDate: bookings.filter((b) => b.date === altDate),
      eventsOnDate: events.filter((e) => e.date === altDate),
      expectedParticipants,
      durationMinutes,
      setupBufferMinutes,
      cleanupBufferMinutes,
      organizerName,
      requiredFacilities,
      excludeEventId: linkedEvent?._id || null,
    });
    alternativeSchedules.push(...altEval.slots.slice(0, 3));
  }

  let suggestedSlots = primaryEval.slots
    .filter((s) => s.organizerAvailable)
    .slice(0, 6);
  if (suggestedSlots.length === 0) {
    suggestedSlots = primaryEval.slots.slice(0, 6);
  }

  const candidateSlotMap = new Map(
    [...primaryEval.slots, ...alternativeSchedules].map((s) => [s.slotKey, s])
  );

  // Deduplicate suggested venues summary
  const seenVenueIds = new Set();
  const suggestedVenues = [];
  for (const slot of suggestedSlots) {
    if (seenVenueIds.has(slot.venueId)) continue;
    seenVenueIds.add(slot.venueId);
    const vDoc = venues.find((v) => v._id.toString() === slot.venueId);
    if (vDoc) {
      suggestedVenues.push({
        venueId: vDoc._id.toString(),
        name: vDoc.name,
        building: vDoc.building,
        capacity: vDoc.capacity,
        facilities: vDoc.facilities || [],
        equipment: vDoc.equipment || [],
      });
    }
  }

  let engine = 'constraint-solver';
  if (suggestedSlots.length > 0) {
    try {
      const llmRaw = await invokeStructuredAi({
        moduleName: 'schedule_optimizer',
        systemPrompt:
          'Select and explain the top conflict-free venue schedule slots using ONLY exact slotKey values provided. Never invent venues, dates, or times. Output JSON: {"ranked":[{"slotKey":"...","explanation":"..."}]}.',
        userPayload: {
          expectedParticipants,
          targetDate,
          candidates: suggestedSlots.map((s) => ({
            slotKey: s.slotKey,
            venueName: s.venueName,
            capacity: s.venueCapacity,
            date: s.date,
            startTime: s.startTime,
            endTime: s.endTime,
            organizerAvailable: s.organizerAvailable,
          })),
        },
      });

      if (llmRaw && Array.isArray(llmRaw.ranked)) {
        const reordered = [];
        for (const item of llmRaw.ranked) {
          if (!item || !candidateSlotMap.has(item.slotKey)) continue;
          const verified = candidateSlotMap.get(item.slotKey);
          reordered.push({
            ...verified,
            explanation: String(item.explanation || '').trim() || verified.explanation,
          });
        }
        if (reordered.length > 0) {
          suggestedSlots = reordered.slice(0, 6);
          engine = 'constraint-solver+llm';
        }
      }
    } catch {
      // Deterministic conflict-free solver remains active on failure
    }
  }

  return {
    engine,
    isSuggestionOnly: true,
    requiresExplicitAdminConfirmation: true,
    targetDate,
    expectedParticipants,
    durationMinutes,
    setupBufferMinutes,
    cleanupBufferMinutes,
    suggestedSlots,
    suggestedVenues,
    conflictingEvents: primaryEval.conflicts,
    alternativeSchedules,
  };
}

/**
 * Explicitly confirmed admin action to apply an optimizer suggestion.
 * Never overwrites existing bookings (createVenueBooking enforces atomic lock + 409)
 * and never reschedules published events unless confirmEventScheduleUpdate is explicitly true.
 */
export async function confirmAndApplyScheduleSuggestion(body = {}, adminUser) {
  if (body.confirmApply !== true) {
    throw new ApiError(
      400,
      'Explicit admin confirmation (confirmApply: true) is required before creating a venue booking from an AI suggestion.'
    );
  }

  const booking = await createVenueBooking(
    {
      venueId: body.venueId,
      eventId: body.eventId || undefined,
      eventTitle: body.eventTitle,
      date: body.date,
      startTime: body.startTime,
      endTime: body.endTime,
      setupBufferMinutes: body.setupBufferMinutes ?? 30,
      cleanupBufferMinutes: body.cleanupBufferMinutes ?? 30,
      expectedParticipants: body.expectedParticipants,
      purpose: body.purpose || 'Booked via AI Schedule Optimizer confirmation',
      autoApprove: true,
      skipEventMutation: body.confirmEventScheduleUpdate !== true,
    },
    adminUser
  );

  // Only reschedule linked event date/time if admin explicitly confirms event rescheduling too
  if (
    body.eventId &&
    body.confirmEventScheduleUpdate === true &&
    mongoose.Types.ObjectId.isValid(body.eventId)
  ) {
    const evt = await Event.findById(body.eventId);
    if (evt) {
      evt.date = body.date;
      evt.time = body.startTime;
      await evt.save();
    }
  }

  return booking;
}
