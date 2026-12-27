import { getEnv } from '../config/env.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { ReminderDispatch } from '../models/ReminderDispatch.js';
import { User } from '../models/User.js';
import { publishDueScheduledAnnouncements } from './announcementService.js';
import { createAndDispatchNotification } from './notificationService.js';
import { runAllWaitlistSweeps } from './waitlistService.js';
import { processWishlistDeadlineReminders } from './wishlistService.js';

let schedulerTimer = null;

function parseTimeParts(timeStr = '09:00 AM') {
  const raw = String(timeStr || '09:00 AM').trim().toUpperCase();
  const ampmMatch = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!ampmMatch) {
    return { hour: 9, minute: 0 };
  }

  let hour = Number(ampmMatch[1]);
  const minute = Number(ampmMatch[2]);
  const meridian = ampmMatch[3]?.toUpperCase();

  if (meridian === 'PM' && hour < 12) hour += 12;
  if (meridian === 'AM' && hour === 12) hour = 0;

  return {
    hour: Math.min(23, Math.max(0, hour)),
    minute: Math.min(59, Math.max(0, minute)),
  };
}

/**
 * Convert a wall-clock YYYY-MM-DD + time string in an IANA timezone (e.g. Asia/Kolkata)
 * into an exact UTC Date instance using two-pass Intl offset resolution.
 */
export function parseEventStartUtc(dateStr, timeStr, timeZone = 'Asia/Kolkata') {
  const match = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const { hour, minute } = parseTimeParts(timeStr);

  const safeTz = timeZone || 'Asia/Kolkata';

  const getOffsetMs = (utcGuess) => {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const parts = {};
    for (const part of formatter.formatToParts(new Date(utcGuess))) {
      parts[part.type] = part.value;
    }
    const tzYear = Number(parts.year);
    const tzMonth = Number(parts.month);
    const tzDay = Number(parts.day);
    const tzHour = Number(parts.hour === '24' ? '0' : parts.hour);
    const tzMinute = Number(parts.minute);
    const tzSecond = Number(parts.second);

    const tzAsUtc = Date.UTC(tzYear, tzMonth - 1, tzDay, tzHour, tzMinute, tzSecond);
    return tzAsUtc - utcGuess;
  };

  try {
    const desiredWallUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
    const offset1 = getOffsetMs(desiredWallUtc);
    const adjusted = desiredWallUtc - offset1;
    const offset2 = getOffsetMs(adjusted);
    return new Date(desiredWallUtc - offset2);
  } catch {
    return new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  }
}

export function formatEventTimeInZone(utcDate, timeZone = 'Asia/Kolkata') {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(utcDate);
  } catch {
    return utcDate.toISOString();
  }
}

async function resolveEligibleUserIdsForEvent(eventId) {
  const eligibleRegs = await Registration.find({
    eventId,
    status: 'approved',
  }).select('submittedBy registrationType teamLeader members participant');

  if (eligibleRegs.length === 0) return [];

  const userIds = new Set();
  const emails = new Set();

  for (const reg of eligibleRegs) {
    if (reg.submittedBy) {
      userIds.add(reg.submittedBy.toString());
    }
    const participants =
      reg.registrationType === 'team'
        ? [reg.teamLeader, ...(reg.members || [])]
        : [reg.participant];
    for (const p of participants) {
      if (p?.email) {
        emails.add(String(p.email).trim().toLowerCase());
      }
    }
  }

  if (emails.size > 0) {
    const matchedUsers = await User.find({
      email: { $in: Array.from(emails) },
    }).select('_id');
    for (const u of matchedUsers) {
      userIds.add(u._id.toString());
    }
  }

  return Array.from(userIds);
}

/**
 * Scan active events and send deduplicated reminder notifications for eligible
 * approved participants when within configured reminder windows (default: 24h, 1h).
 */
export async function processEventReminders(now = new Date()) {
  const env = getEnv();
  const events = await Event.find({
    status: { $nin: ['Cancelled', 'Completed', 'Past'] },
  });

  let remindersDispatched = 0;

  for (const event of events) {
    const tz = event.timezone || env.appTimezone;
    const eventStart = parseEventStartUtc(event.date, event.time, tz);
    if (!eventStart || Number.isNaN(eventStart.getTime())) continue;

    const msUntilStart = eventStart.getTime() - now.getTime();
    if (msUntilStart <= 0) continue;

    const windows =
      Array.isArray(event.reminderOffsetsHours) &&
      event.reminderOffsetsHours.length > 0
        ? [...event.reminderOffsetsHours]
            .map(Number)
            .filter((n) => n > 0)
            .sort((a, b) => a - b)
        : [...env.reminderWindowsHours].sort((a, b) => a - b);

    // Choose the tightest reminder window currently active (e.g. 1h when < 1h, 24h when 1h..24h)
    const activeOffsetHours = windows.find(
      (hours) => msUntilStart <= hours * 3600 * 1000
    );

    if (!activeOffsetHours) continue;

    const recipientIds = await resolveEligibleUserIdsForEvent(event._id);
    if (recipientIds.length === 0) continue;

    const eventStartIso = eventStart.toISOString();
    const formattedLocal = formatEventTimeInZone(eventStart, tz);

    for (const userId of recipientIds) {
      const lockFilter = {
        eventId: event._id,
        userId,
        offsetHours: activeOffsetHours,
        eventStartIso,
      };

      const alreadyDispatched = await ReminderDispatch.exists(lockFilter);
      if (alreadyDispatched) {
        continue;
      }

      // Atomic database lock prevents duplicate reminders across cron ticks or workers
      let lockDoc;
      try {
        lockDoc = await ReminderDispatch.create(lockFilter);
      } catch (err) {
        if (err?.code === 11000) {
          continue;
        }
        throw err;
      }

      const eventKey = `reminder:${event._id.toString()}:${activeOffsetHours}h:${eventStartIso}`;
      const label =
        activeOffsetHours === 1
          ? '1 hour'
          : `${activeOffsetHours} hours`;

      const notification = await createAndDispatchNotification({
        userId,
        type: 'reminder',
        category: 'reminder',
        title: `Event Reminder: ${event.title} starts in under ${label}`,
        message: `"${event.title}" is scheduled for ${formattedLocal} (${tz}) at ${event.venue}. Have your QR pass ready!`,
        actionUrl: `/events/${event.id || event._id.toString()}`,
        actionLabel: 'View Event & Pass',
        relatedEventId: event._id,
        eventKey,
        isCritical: false,
        eventDoc: event,
      });

      if (notification) {
        lockDoc.notificationId = notification._id;
        await lockDoc.save();
        remindersDispatched += 1;
      }
    }
  }

  await Promise.allSettled([
    runAllWaitlistSweeps(now),
    publishDueScheduledAnnouncements(now),
    processWishlistDeadlineReminders(now),
  ]);

  return { remindersDispatched, checkedAt: now.toISOString() };
}

export function startReminderScheduler() {
  if (schedulerTimer) return;
  const { reminderPollIntervalMs } = getEnv();

  // Initial check shortly after startup, then recurring interval
  const initialTimer = setTimeout(() => {
    processEventReminders().catch((err) =>
      console.error('Reminder scheduler error:', err.message)
    );
  }, 3000);
  if (typeof initialTimer.unref === 'function') initialTimer.unref();

  schedulerTimer = setInterval(() => {
    processEventReminders().catch((err) =>
      console.error('Reminder scheduler error:', err.message)
    );
  }, reminderPollIntervalMs);
  if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref();
}

export function stopReminderScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}
