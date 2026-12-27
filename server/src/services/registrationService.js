import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { WaitlistEntry } from '../models/WaitlistEntry.js';
import { validateParticipantObject } from '../utils/validators.js';
import { findEventByIdOrLegacy } from './eventService.js';
import { recordAuditLog } from './auditLogService.js';
import {
  createAndDispatchNotification,
  notifyAllAdmins,
} from './notificationService.js';
import {
  attachPassSummariesToRegistrations,
  ensureActivePassForRegistration,
  revokePassOnRegistrationInactive,
} from './passService.js';
import { processWaitlistForEvent } from './waitlistService.js';

const ACTIVE_STATUSES = ['pending', 'approved'];

export async function syncEventParticipantCount(eventObjectId) {
  const activeRegs = await Registration.find({
    eventId: eventObjectId,
    status: { $in: ACTIVE_STATUSES },
  });

  const totalParticipants = activeRegs.reduce(
    (sum, r) => sum + (Number(r.participantCount) || 1),
    0
  );

  await Event.findByIdAndUpdate(eventObjectId, {
    registeredCount: totalParticipants,
  });

  return totalParticipants;
}

async function generateUniqueRegCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 10; i += 1) {
    const code = `REG-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
    const exists = await Registration.exists({ registrationCode: code });
    if (!exists) return code;
  }
  return `REG-${year}-${Date.now().toString().slice(-6)}`;
}

async function enrichParticipantsCollegeMetadata(participants = []) {
  const emails = Array.from(
    new Set(
      participants
        .map((p) => String(p?.email || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );
  if (emails.length === 0) return participants;

  const users = await User.find({ email: { $in: emails } })
    .select('email collegeId collegeName state city collegeVerificationStatus')
    .lean();
  const userByEmail = new Map(users.map((u) => [u.email, u]));

  return participants.map((p) => {
    const matched = userByEmail.get(String(p.email || '').trim().toLowerCase());
    if (!matched) return p;
    return {
      ...p,
      collegeId: matched.collegeId || null,
      state: matched.state || '',
      city: matched.city || '',
      collegeVerificationStatus: matched.collegeVerificationStatus || '',
    };
  });
}

function getAllParticipantsFromDoc(reg) {
  if (reg.registrationType === 'team') {
    return [reg.teamLeader, ...(reg.members || [])].filter(Boolean);
  }
  return [reg.participant].filter(Boolean);
}

export async function submitRegistration(eventIdParam, studentUser, body = {}) {
  if (!studentUser || studentUser.role !== 'student') {
    throw new ApiError(403, 'Only student accounts can submit registrations.');
  }

  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  if (['Closed', 'Cancelled', 'Completed', 'Past'].includes(event.status)) {
    throw new ApiError(400, 'Registration is currently closed for this event.');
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
    throw new ApiError(400, 'This event only allows individual registration.');
  }
  if (event.registrationType === 'team' && regType !== 'team') {
    throw new ApiError(400, 'This event requires team registration.');
  }

  const requiredFields = event.requiredFields || [];
  const [activeEventRegs, openOffers] = await Promise.all([
    Registration.find({
      eventId: event._id,
      status: { $in: ACTIVE_STATUSES },
    }),
    WaitlistEntry.find({
      eventId: event._id,
      status: 'offered',
      offerExpiresAt: { $gt: new Date() },
    }).select('participantCount'),
  ]);

  const currentOccupied = activeEventRegs.reduce(
    (sum, r) => sum + (Number(r.participantCount) || 1),
    0
  );
  const heldOfferSeats = openOffers.reduce(
    (sum, o) => sum + (Number(o.participantCount) || 1),
    0
  );
  const remainingSeats = Math.max(
    0,
    Number(event.capacity) - currentOccupied - heldOfferSeats
  );

  let normalizedPayload = {};

  if (regType === 'team') {
    const teamName = String(body.teamName || '').trim();
    const teamDescription = String(body.teamDescription || '').trim();
    const rawMembers = Array.isArray(body.members) ? body.members : [];
    const teamSize = 1 + rawMembers.length;

    if (event.requireTeamName && !teamName) {
      throw new ApiError(400, 'Team name is required for this event.', {
        teamName: 'Team name is required.',
      });
    }

    if (teamSize < event.minTeamSize || teamSize > event.maxTeamSize) {
      throw new ApiError(
        400,
        `Team size must be between ${event.minTeamSize} and ${event.maxTeamSize} participants (including Team Leader).`
      );
    }

    if (teamSize > remainingSeats) {
      throw new ApiError(
        400,
        remainingSeats === 0
          ? 'This event has reached full capacity.'
          : `Insufficient capacity: only ${remainingSeats} seat(s) left, but team requires ${teamSize} seat(s).`
      );
    }

    const leaderValidation = validateParticipantObject(
      body.teamLeader || {},
      requiredFields,
      'Team Leader'
    );
    if (Object.keys(leaderValidation.errors).length > 0) {
      throw new ApiError(
        400,
        'Team leader validation failed.',
        leaderValidation.errors
      );
    }

    const normalizedMembers = [];
    for (let i = 0; i < rawMembers.length; i += 1) {
      const mVal = validateParticipantObject(
        rawMembers[i],
        requiredFields,
        `Member ${i + 2}`
      );
      if (Object.keys(mVal.errors).length > 0) {
        const firstMsg = Object.values(mVal.errors)[0];
        throw new ApiError(400, firstMsg, mVal.errors);
      }
      normalizedMembers.push(mVal.normalized);
    }

    const allTeamParticipants = [
      leaderValidation.normalized,
      ...normalizedMembers,
    ];
    const seenEmails = new Set();
    const seenUsns = new Set();

    for (const p of allTeamParticipants) {
      if (p.email) {
        if (seenEmails.has(p.email)) {
          throw new ApiError(
            400,
            `Duplicate email address within team: ${p.email}`
          );
        }
        seenEmails.add(p.email);
      }
      if (p.usn) {
        if (seenUsns.has(p.usn)) {
          throw new ApiError(
            400,
            `Duplicate USN / Student ID within team: ${p.usn}`
          );
        }
        seenUsns.add(p.usn);
      }
    }

    if (
      teamName &&
      activeEventRegs.some(
        (r) =>
          r.registrationType === 'team' &&
          r.teamName.toLowerCase() === teamName.toLowerCase()
      )
    ) {
      throw new ApiError(
        409,
        `A team named "${teamName}" is already registered for this event.`
      );
    }

    if (!event.allowMultipleTeams) {
      const activeEmails = new Set();
      activeEventRegs.forEach((r) => {
        activeEmails.add(r.submittedByEmail);
        getAllParticipantsFromDoc(r).forEach((p) => {
          if (p.email) activeEmails.add(p.email.toLowerCase());
        });
      });

      for (const p of allTeamParticipants) {
        if (activeEmails.has(p.email)) {
          throw new ApiError(
            409,
            `Participant ${p.email} already has an active registration for this event.`
          );
        }
      }
    }

    const [enrichedLeader, ...enrichedMembers] =
      await enrichParticipantsCollegeMetadata([
        leaderValidation.normalized,
        ...normalizedMembers,
      ]);

    normalizedPayload = {
      registrationType: 'team',
      teamName,
      teamDescription,
      teamLeader: enrichedLeader,
      members: enrichedMembers,
      participant: null,
      participantCount: teamSize,
    };
  } else {
    if (remainingSeats < 1) {
      throw new ApiError(400, 'This event has reached full capacity.');
    }

    const partVal = validateParticipantObject(
      body.participant || {},
      requiredFields,
      'Participant'
    );
    if (Object.keys(partVal.errors).length > 0) {
      throw new ApiError(
        400,
        Object.values(partVal.errors)[0],
        partVal.errors
      );
    }

    const alreadyRegistered = activeEventRegs.some((r) => {
      if (r.submittedBy?.toString() === studentUser._id.toString()) return true;
      return getAllParticipantsFromDoc(r).some(
        (p) =>
          p.email === partVal.normalized.email ||
          p.email === studentUser.email.toLowerCase()
      );
    });

    if (alreadyRegistered) {
      throw new ApiError(409, 'You are already registered for this event.');
    }

    const [enrichedParticipant] = await enrichParticipantsCollegeMetadata([
      partVal.normalized,
    ]);

    normalizedPayload = {
      registrationType: 'individual',
      teamName: '',
      teamDescription: '',
      teamLeader: null,
      members: [],
      participant: enrichedParticipant,
      participantCount: 1,
    };
  }

  const neededSeats = normalizedPayload.participantCount || 1;

  // Atomic capacity reservation prevents concurrent requests from overbooking seats
  const reservedEvent = await Event.findOneAndUpdate(
    {
      _id: event._id,
      status: { $nin: ['Closed', 'Cancelled', 'Completed', 'Past'] },
      $expr: {
        $lte: [{ $add: ['$registeredCount', neededSeats] }, '$capacity'],
      },
    },
    { $inc: { registeredCount: neededSeats } },
    { new: true }
  );

  if (!reservedEvent) {
    throw new ApiError(
      400,
      'Insufficient remaining event capacity for this registration.'
    );
  }

  // Ensure direct registration never consumes seats currently held for open waitlist offers
  if (reservedEvent.registeredCount + heldOfferSeats > reservedEvent.capacity) {
    await Event.findByIdAndUpdate(event._id, {
      $inc: { registeredCount: -neededSeats },
    });
    throw new ApiError(
      400,
      'Remaining seats are currently reserved for active waitlist offers.'
    );
  }

  const registrationCode = await generateUniqueRegCode();

  // Security rule: never trust client-provided status or user ID
  let registration;
  try {
    registration = await Registration.create({
      registrationCode,
      eventId: event._id,
      submittedBy: studentUser._id,
      submittedByEmail: studentUser.email,
      ...normalizedPayload,
      status: 'pending',
    });
  } catch (err) {
    await Event.findByIdAndUpdate(event._id, {
      $inc: { registeredCount: -neededSeats },
    });
    throw err;
  }

  const occupiedAfter = await syncEventParticipantCount(event._id);

  // Notify submitting student (plus any registered member accounts) & admins
  await createAndDispatchNotification({
    userId: studentUser._id,
    type: 'registration',
    category: 'registration',
    title:
      regType === 'team'
        ? `Team Registration Submitted (${registrationCode})`
        : `Registration Submitted (${registrationCode})`,
    message:
      regType === 'team'
        ? `Your team "${normalizedPayload.teamName || 'Team'}" (${normalizedPayload.participantCount} members) for "${event.title}" is pending approval.`
        : `Your registration (${registrationCode}) for "${event.title}" is submitted and pending approval.`,
    actionUrl: '/student/registrations',
    actionLabel: 'View My Registrations',
    relatedEventId: event._id,
    relatedRegistrationId: registration._id,
    eventKey: `reg_submit:${registration._id.toString()}`,
    isCritical: true,
    eventDoc: event,
  });

  if (regType === 'team') {
    const memberEmails = (normalizedPayload.members || [])
      .map((m) => String(m.email || '').trim().toLowerCase())
      .filter((e) => e && e !== studentUser.email.toLowerCase());
    if (memberEmails.length > 0) {
      const memberUsers = await User.find({
        email: { $in: memberEmails },
      }).select('_id');
      for (const mUser of memberUsers) {
        await createAndDispatchNotification({
          userId: mUser._id,
          type: 'team',
          category: 'team',
          title: `Added to Team "${normalizedPayload.teamName || 'Team'}"`,
          message: `${studentUser.name} included you in a team registration (${registrationCode}) for "${event.title}" (pending approval).`,
          actionUrl: '/student/registrations',
          actionLabel: 'View Team Registration',
          relatedEventId: event._id,
          relatedRegistrationId: registration._id,
          isCritical: false,
          eventDoc: event,
        });
      }
    }
  }

  await notifyAllAdmins({
    type: 'registration',
    category: 'approval',
    title:
      regType === 'team'
        ? 'New Team Registration — Pending Approval'
        : 'New Registration — Pending Approval',
    message:
      regType === 'team'
        ? `${studentUser.name} submitted team "${normalizedPayload.teamName || 'Team'}" (${normalizedPayload.participantCount} participants, ${registrationCode}) for "${event.title}".`
        : `${studentUser.name} submitted an individual registration (${registrationCode}) for "${event.title}".`,
    actionUrl: '/admin/registrations',
    actionLabel: 'Review Pending Registration',
    relatedEventId: event._id,
    relatedRegistrationId: registration._id,
    isCritical: true,
    eventDoc: event,
    sendEmail: true,
  });

  if (occupiedAfter >= Number(event.capacity)) {
    await notifyAllAdmins({
      type: 'event',
      category: 'registration',
      title: `Event Capacity Reached: ${event.title}`,
      message: `"${event.title}" has reached full participant capacity (${occupiedAfter}/${event.capacity}).`,
      actionUrl: '/admin/events',
      actionLabel: 'Manage Event Capacity',
      relatedEventId: event._id,
      eventKey: `capacity_full:${event._id.toString()}:${event.capacity}`,
      isCritical: false,
      eventDoc: event,
    });
  }

  return registration;
}

export async function listStudentRegistrations(studentUser, { includeInactive = true } = {}) {
  const email = studentUser.email.toLowerCase();
  const query = {
    $or: [
      { submittedBy: studentUser._id },
      { submittedByEmail: email },
      { 'participant.email': email },
      { 'teamLeader.email': email },
      { 'members.email': email },
    ],
  };

  if (!includeInactive) {
    query.status = { $in: ACTIVE_STATUSES };
  }

  const list = await Registration.find(query)
    .populate('eventId')
    .sort({ registeredAt: -1 });
  return attachPassSummariesToRegistrations(list);
}

export async function listAdminRegistrations(filters = {}) {
  const query = {};
  if (filters.eventId && filters.eventId !== 'All') {
    const evt = await findEventByIdOrLegacy(filters.eventId);
    if (evt) query.eventId = evt._id;
  }
  if (filters.registrationType && filters.registrationType !== 'All') {
    query.registrationType = filters.registrationType;
  }
  if (filters.status && filters.status !== 'All') {
    query.status = filters.status;
  }

  const list = await Registration.find(query)
    .populate('eventId')
    .sort({ registeredAt: -1 });
  return attachPassSummariesToRegistrations(list);
}

export async function findRegistrationByIdOrCode(idParam) {
  if (!idParam) return null;
  if (mongoose.Types.ObjectId.isValid(idParam)) {
    const byId = await Registration.findById(idParam);
    if (byId) return byId;
  }
  return Registration.findOne({
    $or: [{ registrationCode: idParam }, { legacyId: idParam }],
  });
}

export async function getRegistrationDetails(idParam, requester) {
  const reg = await findRegistrationByIdOrCode(idParam);
  if (!reg) {
    throw new ApiError(404, 'Registration not found.');
  }

  if (requester.role !== 'admin') {
    const email = requester.email.toLowerCase();
    const owns =
      reg.submittedBy?.toString() === requester._id.toString() ||
      reg.submittedByEmail === email ||
      getAllParticipantsFromDoc(reg).some((p) => p.email === email);

    if (!owns) {
      throw new ApiError(403, 'You do not have permission to view this registration.');
    }
  }

  await reg.populate('eventId');
  return reg;
}

export async function updateRegistrationStatusAdmin(idParam, nextStatus, adminUser) {
  const normalized = String(nextStatus || '').trim().toLowerCase();
  if (!['pending', 'approved', 'rejected', 'cancelled'].includes(normalized)) {
    throw new ApiError(400, 'Invalid registration status.');
  }

  const reg = await findRegistrationByIdOrCode(idParam);
  if (!reg) {
    throw new ApiError(404, 'Registration record not found.');
  }

  if (reg.status === normalized) {
    return reg;
  }

  const wasActive = ACTIVE_STATUSES.includes(reg.status);
  const willBeActive = ACTIVE_STATUSES.includes(normalized);

  if (!wasActive && willBeActive) {
    const event = await Event.findById(reg.eventId);
    if (event) {
      const currentOccupied = await syncEventParticipantCount(event._id);
      const remaining = Math.max(0, Number(event.capacity) - currentOccupied);
      if (reg.participantCount > remaining) {
        throw new ApiError(
          400,
          `Cannot reactivate: event only has ${remaining} seat(s) left, needs ${reg.participantCount}.`
        );
      }
    }
  }

  const prevStatus = reg.status;
  reg.status = normalized;
  reg.reviewedBy = adminUser._id;
  await reg.save();

  await recordAuditLog({
    actor: adminUser,
    actionType:
      normalized === 'approved'
        ? 'REGISTRATION_APPROVED'
        : normalized === 'rejected'
          ? 'REGISTRATION_REJECTED'
          : normalized === 'cancelled'
            ? 'REGISTRATION_CANCELLED'
            : 'REGISTRATION_STATUS_UPDATED',
    targetType: 'registration',
    targetId: reg._id.toString(),
    outcome: 'success',
    before: { status: prevStatus },
    after: { status: normalized, registrationCode: reg.registrationCode },
  });

  let issuedPass = null;
  if (normalized === 'approved') {
    issuedPass = await ensureActivePassForRegistration(reg, adminUser._id);
  } else {
    await revokePassOnRegistrationInactive(
      reg,
      `Registration marked as ${normalized}`,
      adminUser._id
    );
  }

  await syncEventParticipantCount(reg.eventId);

  if (wasActive && !willBeActive) {
    await processWaitlistForEvent(reg.eventId);
  }

  const event = await Event.findById(reg.eventId);
  const statusTitle =
    normalized === 'approved'
      ? 'Registration Approved'
      : normalized === 'rejected'
        ? 'Registration Rejected'
        : `Registration ${normalized.charAt(0).toUpperCase() + normalized.slice(1)}`;

  await createAndDispatchNotification({
    userId: reg.submittedBy,
    type: 'status',
    category: 'approval',
    title: statusTitle,
    message:
      normalized === 'approved'
        ? `Your ${reg.registrationType} registration (${reg.registrationCode}) for "${event?.title || 'Event'}" has been approved.`
        : `Your ${reg.registrationType} registration (${reg.registrationCode}) for "${event?.title || 'Event'}" is now ${normalized}.`,
    actionUrl:
      normalized === 'approved' ? '/student/passes' : '/student/registrations',
    actionLabel:
      normalized === 'approved' ? 'View Event Pass' : 'View Registration',
    relatedEventId: reg.eventId,
    relatedRegistrationId: reg._id,
    isCritical: true,
    eventDoc: event,
  });

  if (normalized === 'approved' && issuedPass) {
    await createAndDispatchNotification({
      userId: reg.submittedBy,
      type: 'pass',
      category: 'pass',
      title: `Digital Event Pass Available (${issuedPass.passCode})`,
      message: `Your QR entry pass (${issuedPass.passCode}) for "${event?.title || 'Event'}" is active and ready to download or print.`,
      actionUrl: '/student/passes',
      actionLabel: 'Open My Event Passes',
      relatedEventId: reg.eventId,
      relatedRegistrationId: reg._id,
      eventKey: `pass_issued:${issuedPass._id.toString()}:${issuedPass.issuedAt?.toISOString() || ''}`,
      isCritical: true,
      eventDoc: event,
      sendEmail: false,
    });
  }

  const [enriched] = await attachPassSummariesToRegistrations([reg]);
  return enriched || reg;
}

export async function cancelStudentRegistration(idParam, studentUser) {
  const reg = await findRegistrationByIdOrCode(idParam);
  if (!reg) {
    throw new ApiError(404, 'Registration not found.');
  }

  const email = studentUser.email.toLowerCase();
  const isOwner =
    reg.submittedBy?.toString() === studentUser._id.toString() ||
    reg.submittedByEmail === email ||
    getAllParticipantsFromDoc(reg).some((p) => p.email === email);

  if (!isOwner && studentUser.role !== 'admin') {
    throw new ApiError(403, 'You can only cancel your own registrations.');
  }

  if (!ACTIVE_STATUSES.includes(reg.status)) {
    throw new ApiError(400, 'This registration is already inactive.');
  }

  const prevStatus = reg.status;
  reg.status = 'cancelled';
  await reg.save();

  await recordAuditLog({
    actor: studentUser,
    actionType: 'REGISTRATION_CANCELLED',
    targetType: 'registration',
    targetId: reg._id.toString(),
    outcome: 'success',
    reason: 'Cancelled registration',
    before: { status: prevStatus },
    after: { status: 'cancelled', registrationCode: reg.registrationCode },
  });

  await revokePassOnRegistrationInactive(
    reg,
    'Cancelled by student',
    studentUser._id
  );

  await syncEventParticipantCount(reg.eventId);
  await processWaitlistForEvent(reg.eventId);
  return reg;
}

export async function getAdminAnalytics() {
  const [events, registrations] = await Promise.all([
    Event.find().sort({ date: 1 }),
    Registration.find().sort({ registeredAt: -1 }),
  ]);

  const activeRegs = registrations.filter((r) =>
    ACTIVE_STATUSES.includes(r.status)
  );
  const individualActive = activeRegs.filter(
    (r) => r.registrationType === 'individual'
  );
  const teamActive = activeRegs.filter((r) => r.registrationType === 'team');

  const totalParticipants = activeRegs.reduce(
    (sum, r) => sum + (Number(r.participantCount) || 1),
    0
  );

  const allActiveParticipants = activeRegs.flatMap((r) =>
    getAllParticipantsFromDoc(r)
  );

  const deptMap = new Map();
  const yearMap = new Map();

  allActiveParticipants.forEach((p) => {
    const dept = p.department || 'Unspecified';
    deptMap.set(dept, (deptMap.get(dept) || 0) + 1);
    const yr = p.academicYear || 'Unspecified';
    yearMap.set(yr, (yearMap.get(yr) || 0) + 1);
  });

  const regStatsByEvent = new Map();
  activeRegs.forEach((r) => {
    const key = r.eventId.toString();
    const curr = regStatsByEvent.get(key) || { registrations: 0, participants: 0 };
    curr.registrations += 1;
    curr.participants += Number(r.participantCount) || 1;
    regStatsByEvent.set(key, curr);
  });

  const eventDistribution = events.map((evt) => {
    const stats = regStatsByEvent.get(evt._id.toString()) || {
      registrations: 0,
      participants: 0,
    };
    return {
      eventId: evt._id.toString(),
      title: evt.title,
      capacity: evt.capacity,
      registrations: stats.registrations,
      participants: stats.participants,
    };
  });

  const trendMap = new Map();
  activeRegs.forEach((r) => {
    const d = new Date(r.registeredAt);
    if (Number.isNaN(d.getTime())) return;
    const key = d.toISOString().slice(0, 10);
    const curr = trendMap.get(key) || { registrations: 0, participants: 0 };
    curr.registrations += 1;
    curr.participants += Number(r.participantCount) || 1;
    trendMap.set(key, curr);
  });

  const registrationTrends = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, vals]) => ({ date, ...vals }));

  return {
    summary: {
      totalEvents: events.length,
      totalRegistrations: registrations.length,
      activeRegistrations: activeRegs.length,
      individualRegistrations: individualActive.length,
      teamRegistrations: teamActive.length,
      totalParticipants,
      totalTeams: teamActive.length,
      pendingRegistrations: registrations.filter((r) => r.status === 'pending')
        .length,
      approvedRegistrations: registrations.filter((r) => r.status === 'approved')
        .length,
      rejectedRegistrations: registrations.filter((r) => r.status === 'rejected')
        .length,
      cancelledRegistrations: registrations.filter(
        (r) => r.status === 'cancelled'
      ).length,
    },
    charts: {
      typeDistribution: [
        { name: 'Individual', value: individualActive.length },
        { name: 'Team', value: teamActive.length },
      ].filter((d) => d.value > 0),
      departmentDistribution: Array.from(deptMap.entries()).map(
        ([department, participants]) => ({ department, participants })
      ),
      yearDistribution: Array.from(yearMap.entries()).map(
        ([year, participants]) => ({ year, participants })
      ),
      eventDistribution,
      registrationTrends,
    },
  };
}
