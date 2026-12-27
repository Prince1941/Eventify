import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { WaitlistEntry } from '../models/WaitlistEntry.js';
import { validateEventInput } from '../utils/validators.js';
import { recordAuditLog } from './auditLogService.js';
import { createAndDispatchNotification } from './notificationService.js';
import { syncVenueBookingsForEvent } from './venueService.js';
import { processWaitlistForEvent } from './waitlistService.js';

async function getEligibleStudentUserIdsForEvent(eventId) {
  const regs = await Registration.find({
    eventId,
    status: { $in: ['approved', 'pending'] },
  }).select('submittedBy registrationType teamLeader members participant');

  if (regs.length === 0) return [];
  const ids = new Set();
  const emails = new Set();

  for (const reg of regs) {
    if (reg.submittedBy) ids.add(reg.submittedBy.toString());
    const parts =
      reg.registrationType === 'team'
        ? [reg.teamLeader, ...(reg.members || [])]
        : [reg.participant];
    for (const p of parts) {
      if (p?.email) emails.add(String(p.email).trim().toLowerCase());
    }
  }

  if (emails.size > 0) {
    const users = await User.find({ email: { $in: Array.from(emails) } }).select(
      '_id'
    );
    for (const u of users) ids.add(u._id.toString());
  }

  return Array.from(ids);
}

export async function findEventByIdOrLegacy(idParam) {
  if (!idParam) return null;
  if (mongoose.Types.ObjectId.isValid(idParam)) {
    const byId = await Event.findById(idParam);
    if (byId) return byId;
  }
  return Event.findOne({ legacyId: idParam });
}

export async function listEvents(query = {}) {
  const filter = {};
  if (query.category && query.category !== 'All') {
    filter.category = query.category;
  }
  if (query.status && query.status !== 'All') {
    filter.status = query.status;
  }
  return Event.find(filter).sort({ date: 1, createdAt: -1 });
}

export async function getEventByIdentifier(idParam) {
  const event = await findEventByIdOrLegacy(idParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }
  return event;
}

export async function createEvent(body, adminUser) {
  validateEventInput(body);

  const regType = body.registrationType || 'individual';
  const minTeamSize =
    regType === 'individual' ? 1 : Number(body.minTeamSize ?? 2);
  const maxTeamSize =
    regType === 'individual' ? 1 : Number(body.maxTeamSize ?? 4);

  const created = await Event.create({
    title: String(body.title).trim(),
    description: String(body.description).trim(),
    category: body.category || 'Technical',
    date: String(body.date).trim(),
    time: String(body.time).trim(),
    venue: String(body.venue).trim(),
    organizer: String(body.organizer).trim(),
    capacity: Number(body.capacity),
    registeredCount: 0,
    image: String(body.image || '').trim(),
    status: body.status || 'Upcoming',
    registrationType: regType,
    minTeamSize,
    maxTeamSize,
    requireTeamName:
      body.requireTeamName !== undefined
        ? Boolean(body.requireTeamName)
        : regType !== 'individual',
    requireTeamLeader: true,
    registrationDeadline: String(
      body.registrationDeadline || body.date || ''
    ).trim(),
    requiredFields:
      Array.isArray(body.requiredFields) && body.requiredFields.length > 0
        ? body.requiredFields
        : undefined,
    allowMultipleTeams: Boolean(body.allowMultipleTeams),
    allowTeamSplit: Boolean(body.allowTeamSplit),
    venueId:
      body.venueId && mongoose.Types.ObjectId.isValid(body.venueId)
        ? body.venueId
        : null,
    registrationInstructions: String(
      body.registrationInstructions || ''
    ).trim(),
    timezone: String(body.timezone || 'Asia/Kolkata').trim(),
    reminderOffsetsHours:
      Array.isArray(body.reminderOffsetsHours) &&
      body.reminderOffsetsHours.length > 0
        ? body.reminderOffsetsHours
        : [24, 1],
    createdBy: adminUser?._id || null,
  });

  await recordAuditLog({
    actor: adminUser,
    actionType: 'EVENT_CREATED',
    targetType: 'event',
    targetId: created._id.toString(),
    outcome: 'success',
    after: { title: created.title, date: created.date, venue: created.venue, capacity: created.capacity },
  });

  return created;
}

export async function updateEvent(idParam, body, actorUser = null) {
  const existing = await findEventByIdOrLegacy(idParam);
  if (!existing) {
    throw new ApiError(404, 'Event not found.');
  }

  validateEventInput(body);

  const prevState = {
    title: existing.title,
    description: existing.description,
    date: existing.date,
    time: existing.time,
    venue: existing.venue,
    status: existing.status,
    capacity: existing.capacity,
  };

  const nextCapacity = Number(body.capacity);
  if (nextCapacity < (existing.registeredCount || 0)) {
    throw new ApiError(
      400,
      `Capacity cannot be less than ${existing.registeredCount} active registered participant(s).`
    );
  }

  const regType = body.registrationType || existing.registrationType;
  const minTeamSize =
    regType === 'individual'
      ? 1
      : Number(body.minTeamSize ?? existing.minTeamSize ?? 2);
  const maxTeamSize =
    regType === 'individual'
      ? 1
      : Number(body.maxTeamSize ?? existing.maxTeamSize ?? 4);

  existing.title = String(body.title).trim();
  existing.description = String(body.description).trim();
  existing.category = body.category || existing.category;
  existing.date = String(body.date).trim();
  existing.time = String(body.time).trim();
  existing.venue = String(body.venue).trim();
  existing.organizer = String(body.organizer).trim();
  existing.capacity = nextCapacity;
  existing.image = String(body.image || '').trim();
  existing.status = body.status || existing.status;
  existing.registrationType = regType;
  existing.minTeamSize = minTeamSize;
  existing.maxTeamSize = maxTeamSize;
  existing.requireTeamName =
    body.requireTeamName !== undefined
      ? Boolean(body.requireTeamName)
      : existing.requireTeamName;
  existing.requireTeamLeader = true;
  existing.registrationDeadline = String(
    body.registrationDeadline !== undefined
      ? body.registrationDeadline
      : existing.registrationDeadline
  ).trim();
  if (Array.isArray(body.requiredFields) && body.requiredFields.length > 0) {
    existing.requiredFields = body.requiredFields;
  }
  existing.allowMultipleTeams =
    body.allowMultipleTeams !== undefined
      ? Boolean(body.allowMultipleTeams)
      : existing.allowMultipleTeams;
  if (body.allowTeamSplit !== undefined) {
    existing.allowTeamSplit = Boolean(body.allowTeamSplit);
  }
  if (body.venueId !== undefined) {
    existing.venueId =
      body.venueId && mongoose.Types.ObjectId.isValid(body.venueId)
        ? body.venueId
        : null;
  }
  existing.registrationInstructions = String(
    body.registrationInstructions !== undefined
      ? body.registrationInstructions
      : existing.registrationInstructions
  ).trim();
  if (body.timezone) {
    existing.timezone = String(body.timezone).trim();
  }
  if (
    Array.isArray(body.reminderOffsetsHours) &&
    body.reminderOffsetsHours.length > 0
  ) {
    existing.reminderOffsetsHours = body.reminderOffsetsHours;
  }

  await existing.save();

  const statusCancelled =
    prevState.status !== 'Cancelled' && existing.status === 'Cancelled';
  const scheduleChanged =
    prevState.date !== existing.date || prevState.time !== existing.time;
  const venueOrDetailsChanged =
    prevState.venue !== existing.venue ||
    prevState.title !== existing.title ||
    prevState.description !== existing.description;

  if (statusCancelled || scheduleChanged || venueOrDetailsChanged) {
    const recipientIds = await getEligibleStudentUserIdsForEvent(existing._id);
    const title = statusCancelled
      ? `Event Cancelled: ${existing.title}`
      : scheduleChanged
        ? `Event Rescheduled: ${existing.title}`
        : `Event Details Updated: ${existing.title}`;

    const message = statusCancelled
      ? `"${existing.title}" has been cancelled. Check Eventify for registration and pass updates.`
      : scheduleChanged
        ? `"${existing.title}" has been rescheduled to ${existing.date} at ${existing.time} (${existing.venue}).`
        : `Updated details/venue for "${existing.title}": ${existing.venue} on ${existing.date} at ${existing.time}.`;

    const isCritical = statusCancelled || scheduleChanged;

    for (const userId of recipientIds) {
      await createAndDispatchNotification({
        userId,
        type: 'event',
        category: statusCancelled ? 'security' : 'event_update',
        title,
        message,
        actionUrl: `/events/${existing.id || existing._id.toString()}`,
        actionLabel: 'View Event Details',
        relatedEventId: existing._id,
        isCritical,
        eventDoc: existing,
      });
    }
  }

  if (statusCancelled || scheduleChanged) {
    await syncVenueBookingsForEvent(existing, {
      cancelled: statusCancelled,
      rescheduled: scheduleChanged,
    });
  }

  if (nextCapacity > (prevState.capacity || 0)) {
    await processWaitlistForEvent(existing._id);
  }

  await recordAuditLog({
    actor: actorUser,
    actionType: statusCancelled ? 'EVENT_CANCELLED' : 'EVENT_UPDATED',
    targetType: 'event',
    targetId: existing._id.toString(),
    outcome: 'success',
    before: prevState,
    after: {
      title: existing.title,
      date: existing.date,
      time: existing.time,
      venue: existing.venue,
      status: existing.status,
      capacity: existing.capacity,
    },
  });

  return existing;
}

export async function deleteEvent(idParam, { force = false, actorUser = null } = {}) {
  const existing = await findEventByIdOrLegacy(idParam);
  if (!existing) {
    throw new ApiError(404, 'Event not found.');
  }

  const activeRegs = await Registration.find({
    eventId: existing._id,
    status: { $in: ['pending', 'approved'] },
  });

  if (activeRegs.length > 0 && !force) {
    throw new ApiError(
      409,
      `Cannot delete "${existing.title}" because ${activeRegs.length} active registration(s) exist.`
    );
  }

  if (activeRegs.length > 0) {
    const recipientIds = await getEligibleStudentUserIdsForEvent(existing._id);
    for (const userId of recipientIds) {
      await createAndDispatchNotification({
        userId,
        type: 'event',
        category: 'security',
        title: `Event Removed: ${existing.title}`,
        message: `"${existing.title}" was cancelled/removed from the campus calendar.`,
        actionUrl: '/events',
        actionLabel: 'Browse Other Events',
        isCritical: true,
        eventDoc: existing,
      });
    }
  }

  await syncVenueBookingsForEvent(existing, { cancelled: true });
  await WaitlistEntry.updateMany(
    { eventId: existing._id, status: { $in: ['waiting', 'offered'] } },
    { $set: { status: 'cancelled' } }
  );
  await Registration.deleteMany({ eventId: existing._id });
  await existing.deleteOne();
  await recordAuditLog({
    actor: actorUser,
    actionType: 'EVENT_DELETED',
    targetType: 'event',
    targetId: existing._id.toString(),
    outcome: 'success',
    before: { title: existing.title, date: existing.date, status: existing.status },
  });
  return existing;
}
