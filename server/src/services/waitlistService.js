import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { WaitlistEntry } from '../models/WaitlistEntry.js';
import { validateParticipantObject } from '../utils/validators.js';
import { findEventByIdOrLegacy } from './eventService.js';
import {
  createAndDispatchNotification,
  notifyAllAdmins,
} from './notificationService.js';

const ACTIVE_REG_STATUSES = ['pending', 'approved'];

async function generateWaitlistCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 8; i += 1) {
    const code = `WAIT-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await WaitlistEntry.exists({ waitlistCode: code });
    if (!exists) return code;
  }
  return `WAIT-${year}-${Date.now().toString().slice(-6)}`;
}

async function generateRegCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 8; i += 1) {
    const code = `REG-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await Registration.exists({ registrationCode: code });
    if (!exists) return code;
  }
  return `REG-${year}-${Date.now().toString().slice(-6)}`;
}

function getParticipantsFromEntry(entry) {
  if (!entry) return [];
  if (entry.registrationType === 'team') {
    return [entry.teamLeader, ...(entry.members || [])].filter(Boolean);
  }
  return [entry.participant].filter(Boolean);
}

export async function computeQueuePosition(entry) {
  if (!entry || entry.status !== 'waiting') return null;
  const ahead = await WaitlistEntry.countDocuments({
    eventId: entry.eventId,
    status: 'waiting',
    createdAt: { $lt: entry.createdAt },
  });
  return ahead + 1;
}

export async function joinEventWaitlist(eventIdParam, studentUser, body = {}) {
  if (!studentUser || studentUser.role !== 'student') {
    throw new ApiError(403, 'Only student accounts can join the waitlist.');
  }

  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  if (['Closed', 'Cancelled', 'Completed', 'Past'].includes(event.status)) {
    throw new ApiError(400, 'Waitlist is closed for this event.');
  }

  if (event.registrationDeadline) {
    const today = new Date().toISOString().slice(0, 10);
    if (today > event.registrationDeadline) {
      throw new ApiError(
        400,
        `Registration deadline (${event.registrationDeadline}) has passed.`
      );
    }
  }

  const regType =
    body.registrationType ||
    (event.registrationType === 'team' ? 'team' : 'individual');

  if (event.registrationType === 'individual' && regType !== 'individual') {
    throw new ApiError(400, 'This event only allows individual entries.');
  }
  if (event.registrationType === 'team' && regType !== 'team') {
    throw new ApiError(400, 'This event requires team entries.');
  }

  // Prevent duplicate active registration or active waitlist entry
  const existingReg = await Registration.exists({
    eventId: event._id,
    status: { $in: ACTIVE_REG_STATUSES },
    $or: [
      { submittedBy: studentUser._id },
      { submittedByEmail: studentUser.email.toLowerCase() },
      { 'participant.email': studentUser.email.toLowerCase() },
      { 'teamLeader.email': studentUser.email.toLowerCase() },
      { 'members.email': studentUser.email.toLowerCase() },
    ],
  });
  if (existingReg) {
    throw new ApiError(409, 'You already have an active registration for this event.');
  }

  const existingWait = await WaitlistEntry.findOne({
    eventId: event._id,
    userId: studentUser._id,
    status: { $in: ['waiting', 'offered'] },
  });
  if (existingWait) {
    throw new ApiError(409, 'You are already on the waitlist for this event.');
  }

  const requiredFields = event.requiredFields || [];
  let payload;

  if (regType === 'team') {
    const teamName = String(body.teamName || '').trim();
    const rawMembers = Array.isArray(body.members) ? body.members : [];
    const teamSize = 1 + rawMembers.length;

    if (event.requireTeamName && !teamName) {
      throw new ApiError(400, 'Team name is required for team waitlist entries.');
    }
    if (teamSize < event.minTeamSize || teamSize > event.maxTeamSize) {
      throw new ApiError(
        400,
        `Team size must preserve event limits (${event.minTeamSize}–${event.maxTeamSize} participants).`
      );
    }

    const leaderVal = validateParticipantObject(
      body.teamLeader || {
        name: studentUser.name,
        email: studentUser.email,
        phone: studentUser.phone || '9000000000',
        usn: studentUser.usn || 'TBD',
        department: studentUser.department || 'Computer Science and Engineering',
        academicYear: studentUser.year || '3rd Year',
        college: studentUser.college || 'Eventify Campus',
      },
      requiredFields,
      'Team Leader'
    );
    if (Object.keys(leaderVal.errors).length > 0) {
      throw new ApiError(400, Object.values(leaderVal.errors)[0], leaderVal.errors);
    }

    const normalizedMembers = [];
    for (let i = 0; i < rawMembers.length; i += 1) {
      const mVal = validateParticipantObject(
        rawMembers[i],
        requiredFields,
        `Member ${i + 2}`
      );
      if (Object.keys(mVal.errors).length > 0) {
        throw new ApiError(400, Object.values(mVal.errors)[0], mVal.errors);
      }
      normalizedMembers.push(mVal.normalized);
    }

    const allParts = [leaderVal.normalized, ...normalizedMembers];
    const emails = new Set();
    const usns = new Set();
    for (const p of allParts) {
      if (p.email) {
        if (emails.has(p.email)) {
          throw new ApiError(400, `Duplicate email in waitlist team: ${p.email}`);
        }
        emails.add(p.email);
      }
      if (p.usn) {
        if (usns.has(p.usn)) {
          throw new ApiError(400, `Duplicate USN in waitlist team: ${p.usn}`);
        }
        usns.add(p.usn);
      }
    }

    payload = {
      registrationType: 'team',
      teamName,
      teamDescription: String(body.teamDescription || '').trim(),
      teamLeader: leaderVal.normalized,
      members: normalizedMembers,
      participant: null,
      participantCount: teamSize,
    };
  } else {
    const partVal = validateParticipantObject(
      body.participant || {
        name: studentUser.name,
        email: studentUser.email,
        phone: studentUser.phone || '9000000000',
        usn: studentUser.usn || 'TBD',
        department: studentUser.department || 'Computer Science and Engineering',
        academicYear: studentUser.year || '3rd Year',
        college: studentUser.college || 'Eventify Campus',
      },
      requiredFields,
      'Participant'
    );
    if (Object.keys(partVal.errors).length > 0) {
      throw new ApiError(400, Object.values(partVal.errors)[0], partVal.errors);
    }
    payload = {
      registrationType: 'individual',
      teamName: '',
      teamDescription: '',
      teamLeader: null,
      members: [],
      participant: partVal.normalized,
      participantCount: 1,
    };
  }

  // Only allow waitlist when event cannot fit this entry right now
  const remainingSeats = Math.max(
    0,
    Number(event.capacity) - Number(event.registeredCount || 0)
  );
  if (remainingSeats >= payload.participantCount) {
    throw new ApiError(
      400,
      `Seats are currently available (${remainingSeats} left). Please register directly instead of joining the waitlist.`
    );
  }

  const offerDeadlineHours = Math.max(
    1,
    Math.min(168, Number(body.offerDeadlineHours) || 24)
  );

  const entry = await WaitlistEntry.create({
    waitlistCode: await generateWaitlistCode(),
    eventId: event._id,
    userId: studentUser._id,
    submittedByEmail: studentUser.email,
    ...payload,
    splitAllowed: Boolean(body.splitAllowed) && Boolean(event.allowTeamSplit),
    offerDeadlineHours,
    status: 'waiting',
  });

  const position = await computeQueuePosition(entry);
  await entry.populate('eventId', 'title date time venue category capacity registeredCount');

  return {
    ...entry.toJSON(),
    position,
  };
}

/**
 * Expire unclaimed waitlist offers whose deadline passed and cascade freed seats.
 */
export async function expireStaleWaitlistOffers(eventId = null, now = new Date()) {
  const filter = {
    status: 'offered',
    offerExpiresAt: { $lte: now },
  };
  if (eventId) {
    filter.eventId = eventId;
  }

  const staleOffers = await WaitlistEntry.find(filter);
  const impactedEventIds = new Set();

  for (const offer of staleOffers) {
    const updated = await WaitlistEntry.findOneAndUpdate(
      { _id: offer._id, status: 'offered', offerExpiresAt: { $lte: now } },
      { $set: { status: 'expired' } },
      { new: true }
    );
    if (!updated) continue;

    impactedEventIds.add(updated.eventId.toString());
    const eventDoc = await Event.findById(updated.eventId);

    await createAndDispatchNotification({
      userId: updated.userId,
      type: 'waitlist',
      category: 'waitlist',
      title: `Waitlist Seat Offer Expired (${eventDoc?.title || 'Event'})`,
      message: `Your waitlist offer (${updated.waitlistCode}) expired unclaimed and seats moved to the next eligible entry.`,
      actionUrl: `/events/${updated.eventId.toString()}`,
      actionLabel: 'View Event',
      relatedEventId: updated.eventId,
      eventKey: `waitlist_expired:${updated._id.toString()}`,
      isCritical: false,
      eventDoc,
      sendEmail: false,
    });
  }

  for (const evtId of impactedEventIds) {
    if (!eventId) {
      await processWaitlistForEvent(evtId, now);
    }
  }

  return { expiredCount: staleOffers.length };
}

/**
 * Automatically offer newly available seats to eligible FIFO waitlisted entries
 * without ever exceeding event capacity or splitting teams unless explicitly permitted.
 */
export async function processWaitlistForEvent(eventIdParam, now = new Date()) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event || ['Closed', 'Cancelled', 'Completed', 'Past'].includes(event.status)) {
    return { offeredCount: 0, expiredCount: 0 };
  }

  if (event.registrationDeadline) {
    const today = now.toISOString().slice(0, 10);
    if (today > event.registrationDeadline) {
      return { offeredCount: 0, expiredCount: 0 };
    }
  }

  const { expiredCount } = await expireStaleWaitlistOffers(event._id, now);

  // Sync actual active participants + currently held open offers
  const [activeRegs, openOffers, waitingQueue] = await Promise.all([
    Registration.find({
      eventId: event._id,
      status: { $in: ACTIVE_REG_STATUSES },
    }).select('participantCount'),
    WaitlistEntry.find({
      eventId: event._id,
      status: 'offered',
      offerExpiresAt: { $gt: now },
    }).select('participantCount'),
    WaitlistEntry.find({
      eventId: event._id,
      status: 'waiting',
    }).sort({ createdAt: 1 }),
  ]);

  const registeredOccupied = activeRegs.reduce(
    (sum, r) => sum + (Number(r.participantCount) || 1),
    0
  );
  const heldOfferSeats = openOffers.reduce(
    (sum, o) => sum + (Number(o.participantCount) || 1),
    0
  );

  let availableToOffer = Math.max(
    0,
    Number(event.capacity) - registeredOccupied - heldOfferSeats
  );

  if (availableToOffer <= 0 || waitingQueue.length === 0) {
    return { offeredCount: 0, expiredCount };
  }

  let offeredCount = 0;

  for (const candidate of waitingQueue) {
    if (availableToOffer <= 0) break;

    const needed = Number(candidate.participantCount) || 1;
    if (needed > availableToOffer) {
      // Never split a team unless BOTH event and entry explicitly permit it
      if (
        candidate.registrationType === 'team' &&
        candidate.splitAllowed &&
        event.allowTeamSplit &&
        availableToOffer >= event.minTeamSize
      ) {
        const keptMembers = (candidate.members || []).slice(
          0,
          Math.max(0, availableToOffer - 1)
        );
        const adjustedCount = 1 + keptMembers.length;
        candidate.members = keptMembers;
        candidate.participantCount = adjustedCount;
      } else {
        continue;
      }
    }

    const offerSeats = Number(candidate.participantCount) || 1;
    if (offerSeats > availableToOffer) continue;

    const offerExpiresAt = new Date(
      now.getTime() + (Number(candidate.offerDeadlineHours) || 24) * 3600 * 1000
    );

    const lockedOffer = await WaitlistEntry.findOneAndUpdate(
      { _id: candidate._id, status: 'waiting' },
      {
        $set: {
          status: 'offered',
          offeredAt: now,
          offerExpiresAt,
          members: candidate.members,
          participantCount: offerSeats,
        },
      },
      { new: true }
    );

    if (!lockedOffer) continue;

    availableToOffer -= offerSeats;
    offeredCount += 1;

    await createAndDispatchNotification({
      userId: lockedOffer.userId,
      type: 'waitlist',
      category: 'waitlist',
      title: `Waitlist Spot Available: ${event.title}`,
      message: `${offerSeats} seat(s) opened for "${event.title}" (${lockedOffer.waitlistCode}). Accept your offer before ${offerExpiresAt.toLocaleString()} or it moves to the next student.`,
      actionUrl: `/events/${event.id || event._id.toString()}`,
      actionLabel: 'Accept Waitlist Offer',
      relatedEventId: event._id,
      eventKey: `waitlist_offer:${lockedOffer._id.toString()}:${offerExpiresAt.toISOString()}`,
      isCritical: true,
      eventDoc: event,
    });
  }

  return { offeredCount, expiredCount };
}

export async function acceptWaitlistOffer(entryId, studentUser) {
  if (!mongoose.Types.ObjectId.isValid(entryId)) {
    throw new ApiError(400, 'Invalid waitlist entry ID.');
  }

  const now = new Date();
  const entry = await WaitlistEntry.findById(entryId);
  if (!entry) {
    throw new ApiError(404, 'Waitlist entry not found.');
  }
  if (entry.userId.toString() !== studentUser._id.toString()) {
    throw new ApiError(403, 'You can only accept your own waitlist offer.');
  }
  if (entry.status !== 'offered') {
    throw new ApiError(400, `Waitlist entry is "${entry.status}" and cannot be accepted.`);
  }
  if (entry.offerExpiresAt && entry.offerExpiresAt <= now) {
    await expireStaleWaitlistOffers(entry.eventId, now);
    await processWaitlistForEvent(entry.eventId, now);
    throw new ApiError(400, 'This waitlist offer has expired and moved to the next candidate.');
  }

  const neededSeats = Number(entry.participantCount) || 1;

  // Atomically claim the offer first
  const claimed = await WaitlistEntry.findOneAndUpdate(
    { _id: entry._id, status: 'offered', offerExpiresAt: { $gt: now } },
    { $set: { status: 'accepted' } },
    { new: true }
  );
  if (!claimed) {
    throw new ApiError(409, 'Waitlist offer is no longer active.');
  }

  // Atomically reserve event capacity so capacity can never be exceeded
  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: entry.eventId,
      status: { $nin: ['Closed', 'Cancelled', 'Completed', 'Past'] },
      $expr: {
        $lte: [{ $add: ['$registeredCount', neededSeats] }, '$capacity'],
      },
    },
    { $inc: { registeredCount: neededSeats } },
    { new: true }
  );

  if (!reservedEvent) {
    await WaitlistEntry.findByIdAndUpdate(entry._id, {
      $set: { status: 'waiting', offeredAt: null, offerExpiresAt: null },
    });
    throw new ApiError(400, 'No remaining event capacity to accept this waitlist offer.');
  }

  const reg = await Registration.create({
    registrationCode: await generateRegCode(),
    eventId: reservedEvent._id,
    submittedBy: studentUser._id,
    submittedByEmail: studentUser.email,
    registrationType: entry.registrationType,
    teamName: entry.teamName || '',
    teamDescription: entry.teamDescription || '',
    teamLeader: entry.teamLeader,
    members: entry.members || [],
    participant: entry.participant,
    participantCount: neededSeats,
    status: 'pending',
  });

  claimed.convertedRegistrationId = reg._id;
  await claimed.save();

  await createAndDispatchNotification({
    userId: studentUser._id,
    type: 'registration',
    category: 'registration',
    title: `Waitlist Confirmed -> Registration Submitted (${reg.registrationCode})`,
    message: `Your waitlist offer for "${reservedEvent.title}" is now an active registration (${reg.registrationCode}) pending Admin approval.`,
    actionUrl: '/student/registrations',
    actionLabel: 'View Registrations',
    relatedEventId: reservedEvent._id,
    relatedRegistrationId: reg._id,
    isCritical: true,
    eventDoc: reservedEvent,
  });

  await notifyAllAdmins({
    type: 'registration',
    category: 'registration',
    title: `Waitlist Claimed (${reservedEvent.title})`,
    message: `${studentUser.name} accepted waitlist offer ${entry.waitlistCode} (${neededSeats} seat(s)) for "${reservedEvent.title}".`,
    actionUrl: '/admin/registrations',
    actionLabel: 'Review Registration',
    relatedEventId: reservedEvent._id,
    relatedRegistrationId: reg._id,
    sendEmail: false,
  });

  await reg.populate('eventId');
  return { waitlistEntry: claimed, registration: reg };
}

export async function declineOrCancelWaitlist(entryId, studentUser) {
  if (!mongoose.Types.ObjectId.isValid(entryId)) {
    throw new ApiError(400, 'Invalid waitlist entry ID.');
  }
  const entry = await WaitlistEntry.findById(entryId);
  if (!entry) {
    throw new ApiError(404, 'Waitlist entry not found.');
  }
  if (
    entry.userId.toString() !== studentUser._id.toString() &&
    studentUser.role !== 'admin'
  ) {
    throw new ApiError(403, 'You are not permitted to update this waitlist entry.');
  }
  if (!['waiting', 'offered'].includes(entry.status)) {
    throw new ApiError(400, `Waitlist entry is already "${entry.status}".`);
  }

  const wasOffered = entry.status === 'offered';
  entry.status = wasOffered ? 'declined' : 'cancelled';
  await entry.save();

  if (wasOffered) {
    await processWaitlistForEvent(entry.eventId, new Date());
  }

  return entry;
}

export async function listMyWaitlist(studentUser) {
  await expireStaleWaitlistOffers(null, new Date());
  const entries = await WaitlistEntry.find({ userId: studentUser._id })
    .populate('eventId', 'title date time venue category capacity registeredCount status registrationDeadline')
    .sort({ createdAt: -1 });

  return Promise.all(
    entries.map(async (entry) => ({
      ...entry.toJSON(),
      position: await computeQueuePosition(entry),
    }))
  );
}

export async function listEventWaitlistAdmin(eventIdParam, { page = 1, limit = 25 } = {}) {
  const query = {};
  if (eventIdParam && eventIdParam !== 'All') {
    const evt = await findEventByIdOrLegacy(eventIdParam);
    if (!evt) throw new ApiError(404, 'Event not found.');
    query.eventId = evt._id;
    await expireStaleWaitlistOffers(evt._id, new Date());
  } else {
    await expireStaleWaitlistOffers(null, new Date());
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const skip = (safePage - 1) * safeLimit;

  const [entries, totalCount] = await Promise.all([
    WaitlistEntry.find(query)
      .populate('eventId', 'title date time venue capacity registeredCount status')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(safeLimit),
    WaitlistEntry.countDocuments(query),
  ]);

  const enriched = await Promise.all(
    entries.map(async (entry) => ({
      ...entry.toJSON(),
      position: await computeQueuePosition(entry),
      participantCount: entry.participantCount,
      participants: getParticipantsFromEntry(entry),
    }))
  );

  return {
    entries: enriched,
    totalCount,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(totalCount / safeLimit)),
  };
}

export async function runAllWaitlistSweeps(now = new Date()) {
  const { expiredCount } = await expireStaleWaitlistOffers(null, now);
  return { expiredCount };
}
