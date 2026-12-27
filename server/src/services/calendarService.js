import { Registration } from '../models/Registration.js';
import { WaitlistEntry } from '../models/WaitlistEntry.js';
import { WishlistItem } from '../models/WishlistItem.js';
import { findEventByIdOrLegacy } from './eventService.js';
import { parseEventStartUtc } from './reminderService.js';

function escapeIcsText(value = '') {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsUtc(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function buildEventWindow(eventDoc) {
  const tz = eventDoc.timezone || 'Asia/Kolkata';
  const start = parseEventStartUtc(eventDoc.date, eventDoc.time || '09:00 AM', tz);
  if (!start || Number.isNaN(start.getTime())) {
    return { start: null, end: null };
  }
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  return { start, end };
}

export async function getStudentPersonalCalendar(studentUser, filters = {}) {
  const email = studentUser.email.toLowerCase();
  const includeWishlist = String(filters.includeWishlist) === 'true';

  const [myRegs, myWaitlist, myWishlist] = await Promise.all([
    Registration.find({
      $or: [
        { submittedBy: studentUser._id },
        { submittedByEmail: email },
        { 'participant.email': email },
        { 'teamLeader.email': email },
        { 'members.email': email },
      ],
    })
      .populate('eventId')
      .sort({ registeredAt: -1 }),
    WaitlistEntry.find({
      userId: studentUser._id,
      status: { $in: ['waiting', 'offered'] },
    }).populate('eventId'),
    includeWishlist
      ? WishlistItem.find({ userId: studentUser._id }).populate('eventId')
      : Promise.resolve([]),
  ]);

  const byEventId = new Map();

  for (const reg of myRegs) {
    const evt = reg.eventId;
    if (!evt) continue;
    const key = evt._id.toString();
    byEventId.set(key, {
      event: evt.toJSON(),
      source: 'registration',
      registrationId: reg.registrationCode,
      registrationType: reg.registrationType,
      teamName: reg.teamName || '',
      registrationStatus: reg.status,
    });
  }

  for (const wait of myWaitlist) {
    const evt = wait.eventId;
    if (!evt) continue;
    const key = evt._id.toString();
    if (!byEventId.has(key)) {
      byEventId.set(key, {
        event: evt.toJSON(),
        source: 'waitlist',
        registrationId: wait.waitlistCode,
        registrationType: wait.registrationType,
        teamName: wait.teamName || '',
        registrationStatus: `waitlist_${wait.status}`,
      });
    }
  }

  for (const wish of myWishlist) {
    const evt = wish.eventId;
    if (!evt) continue;
    const key = evt._id.toString();
    if (!byEventId.has(key)) {
      byEventId.set(key, {
        event: evt.toJSON(),
        source: 'wishlist',
        registrationId: '',
        registrationType: evt.registrationType,
        teamName: '',
        registrationStatus: 'saved',
      });
    }
  }

  let items = Array.from(byEventId.values()).map((item) => {
    const { start, end } = buildEventWindow(item.event);
    return {
      ...item,
      startUtc: start ? start.toISOString() : null,
      endUtc: end ? end.toISOString() : null,
      conflictsWith: [],
      hasConflict: false,
    };
  });

  // Detect overlapping schedules for active/non-cancelled entries
  for (let i = 0; i < items.length; i += 1) {
    const a = items[i];
    if (
      !a.startUtc ||
      !a.endUtc ||
      ['rejected', 'cancelled'].includes(a.registrationStatus) ||
      a.event.status === 'Cancelled'
    ) {
      continue;
    }
    const aStart = new Date(a.startUtc).getTime();
    const aEnd = new Date(a.endUtc).getTime();

    for (let j = i + 1; j < items.length; j += 1) {
      const b = items[j];
      if (
        !b.startUtc ||
        !b.endUtc ||
        ['rejected', 'cancelled'].includes(b.registrationStatus) ||
        b.event.status === 'Cancelled'
      ) {
        continue;
      }
      const bStart = new Date(b.startUtc).getTime();
      const bEnd = new Date(b.endUtc).getTime();

      if (aStart < bEnd && bStart < aEnd) {
        a.hasConflict = true;
        b.hasConflict = true;
        a.conflictsWith.push({
          eventId: b.event.id,
          title: b.event.title,
          date: b.event.date,
          time: b.event.time,
        });
        b.conflictsWith.push({
          eventId: a.event.id,
          title: a.event.title,
          date: a.event.date,
          time: a.event.time,
        });
      }
    }
  }

  if (filters.category && filters.category !== 'All') {
    items = items.filter((item) => item.event.category === filters.category);
  }
  if (filters.status && filters.status !== 'All') {
    const st = String(filters.status).toLowerCase();
    items = items.filter(
      (item) =>
        item.registrationStatus.toLowerCase() === st ||
        String(item.event.status || '').toLowerCase() === st
    );
  }

  items.sort((a, b) =>
    String(a.event.date || '').localeCompare(String(b.event.date || ''))
  );

  return {
    items,
    conflictCount: items.filter((i) => i.hasConflict).length,
  };
}

export function buildIcsCalendarPayload(eventsOrItems, calendarName = 'Eventify Campus Calendar') {
  const nowStamp = formatIcsUtc(new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Eventify//College Event Management System//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const entry of eventsOrItems) {
    const event = entry.event || entry;
    const { start, end } = buildEventWindow(event);
    if (!start || !end) continue;

    const uid = `${event.id || event._id}@eventify.local`;
    const statusNote = entry.registrationStatus
      ? `Registration Status: ${entry.registrationStatus}`
      : `Event Status: ${event.status || 'Upcoming'}`;
    const desc = `${event.description || ''}\n\n${statusNote}\nOrganizer: ${event.organizer || 'Campus Committee'}`;

    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${uid}`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${formatIcsUtc(start)}`);
    lines.push(`DTEND:${formatIcsUtc(end)}`);
    lines.push(`SUMMARY:${escapeIcsText(event.title)}`);
    lines.push(`LOCATION:${escapeIcsText(event.venue || '')}`);
    lines.push(`DESCRIPTION:${escapeIcsText(desc)}`);
    lines.push(
      `STATUS:${event.status === 'Cancelled' ? 'CANCELLED' : 'CONFIRMED'}`
    );
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export async function generateEventIcsFile(eventIdParam) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    return null;
  }
  const ics = buildIcsCalendarPayload([event], event.title);
  return { event, ics };
}
