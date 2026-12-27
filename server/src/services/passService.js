import crypto from 'node:crypto';
import { getEnv } from '../config/env.js';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Attendance } from '../models/Attendance.js';
import { Event } from '../models/Event.js';
import { EventPass } from '../models/EventPass.js';
import { Registration } from '../models/Registration.js';
import { findEventByIdOrLegacy } from './eventService.js';
import {
  createAndDispatchNotification,
  notifyAllAdmins,
} from './notificationService.js';
import { recordAttendanceEngagement } from './gamificationService.js';

function getEncryptionKey() {
  const { jwtSecret } = getEnv();
  const secret = process.env.PASS_ENCRYPTION_SECRET || `${jwtSecret}:eventify_pass_aes`;
  return crypto.createHash('sha256').update(secret).digest();
}

export function generateRawPassToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashPassToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

function encryptPassToken(rawToken) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(rawToken, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function decryptPassToken(encryptedPayload) {
  const parts = String(encryptedPayload || '').split('.');
  if (parts.length !== 3) {
    throw new ApiError(500, 'Corrupted pass token envelope.');
  }
  const [ivB64, tagB64, cipherB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(cipherB64, 'base64url');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

async function generateUniquePassCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 10; i += 1) {
    const code = `PASS-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await EventPass.exists({ passCode: code });
    if (!exists) return code;
  }
  return `PASS-${year}-${Date.now().toString().slice(-6)}`;
}

function extractParticipantsFromRegistration(reg) {
  if (!reg) return [];
  if (reg.registrationType === 'team') {
    return [reg.teamLeader, ...(reg.members || [])].filter(Boolean);
  }
  return [reg.participant].filter(Boolean);
}

function sanitizePassSummary(passDoc, participantCount = 1) {
  if (!passDoc) return null;
  return {
    id: passDoc._id.toString(),
    passCode: passDoc.passCode,
    status: passDoc.status,
    issuedAt: passDoc.issuedAt,
    usedAt: passDoc.usedAt,
    revokedAt: passDoc.revokedAt,
    revokedReason: passDoc.revokedReason || '',
    checkedInMembers: passDoc.checkedInMembers || [],
    checkedInCount: (passDoc.checkedInMembers || []).length,
    totalParticipants: participantCount,
  };
}

function serializeStudentPass(passDoc, registrationDoc, eventDoc) {
  const qrToken =
    passDoc.status === 'active' && registrationDoc.status === 'approved'
      ? decryptPassToken(passDoc.encryptedToken)
      : null;

  const participants = extractParticipantsFromRegistration(registrationDoc);
  const checkedInSet = new Set(
    (passDoc.checkedInMembers || []).map((m) => String(m.email || '').toLowerCase())
  );

  return {
    id: passDoc._id.toString(),
    passCode: passDoc.passCode,
    status: passDoc.status,
    qrToken,
    issuedAt: passDoc.issuedAt,
    usedAt: passDoc.usedAt,
    revokedAt: passDoc.revokedAt,
    revokedReason: passDoc.revokedReason || '',
    registrationId: registrationDoc.registrationCode,
    registrationType: registrationDoc.registrationType,
    registrationStatus: registrationDoc.status,
    teamName: registrationDoc.teamName || '',
    teamDescription: registrationDoc.teamDescription || '',
    participantCount: registrationDoc.participantCount,
    checkedInCount: (passDoc.checkedInMembers || []).length,
    participants: participants.map((p, idx) => ({
      name: p.name,
      email: p.email,
      phone: p.phone,
      usn: p.usn,
      department: p.department,
      academicYear: p.academicYear,
      college: p.college,
      isLeader: registrationDoc.registrationType === 'team' && idx === 0,
      checkedIn: checkedInSet.has(String(p.email || '').toLowerCase()),
    })),
    event: eventDoc
      ? {
          id: eventDoc.id || eventDoc._id.toString(),
          title: eventDoc.title,
          category: eventDoc.category,
          date: eventDoc.date,
          time: eventDoc.time,
          venue: eventDoc.venue,
          organizer: eventDoc.organizer,
          image: eventDoc.image || '',
        }
      : null,
  };
}

async function resolveRegistration(idParam) {
  if (!idParam) return null;
  if (/^[a-f\d]{24}$/i.test(idParam)) {
    const byId = await Registration.findById(idParam);
    if (byId) return byId;
  }
  return Registration.findOne({
    $or: [{ registrationCode: idParam }, { legacyId: idParam }],
  });
}

/**
 * Automatically issues or activates a cryptographically signed QR pass
 * when a registration reaches 'approved' status. Never issues for non-approved.
 */
export async function ensureActivePassForRegistration(
  registrationDoc,
  actorUserId = null
) {
  if (!registrationDoc || registrationDoc.status !== 'approved') {
    return null;
  }

  let existing = await EventPass.findOne({
    registrationId: registrationDoc._id,
  });

  if (existing && existing.status === 'active') {
    return existing;
  }

  const rawToken = generateRawPassToken();
  const tokenHash = hashPassToken(rawToken);
  const encryptedToken = encryptPassToken(rawToken);

  if (existing) {
    existing.tokenHash = tokenHash;
    existing.encryptedToken = encryptedToken;
    existing.status = 'active';
    existing.issuedAt = new Date();
    existing.issuedBy = actorUserId;
    existing.usedAt = null;
    existing.revokedAt = null;
    existing.revokedBy = null;
    existing.revokedReason = '';
    existing.checkedInMembers = [];
    await existing.save();
    return existing;
  }

  const passCode = await generateUniquePassCode();
  existing = await EventPass.create({
    passCode,
    registrationId: registrationDoc._id,
    eventId: registrationDoc.eventId,
    submittedBy: registrationDoc.submittedBy,
    tokenHash,
    encryptedToken,
    status: 'active',
    issuedAt: new Date(),
    issuedBy: actorUserId,
  });

  return existing;
}

/**
 * Automatically revokes any non-revoked pass when a registration is rejected,
 * cancelled, or reverted to pending.
 */
export async function revokePassOnRegistrationInactive(
  registrationDoc,
  reason = 'Registration is no longer approved.',
  actorUserId = null
) {
  if (!registrationDoc) return null;

  const pass = await EventPass.findOne({
    registrationId: registrationDoc._id,
  });
  if (!pass || pass.status === 'revoked') {
    return pass;
  }

  pass.status = 'revoked';
  pass.revokedAt = new Date();
  pass.revokedBy = actorUserId;
  pass.revokedReason = reason;
  await pass.save();
  return pass;
}

export async function attachPassSummariesToRegistrations(registrations = []) {
  if (!Array.isArray(registrations) || registrations.length === 0) return [];
  const regIds = registrations.map((r) => r._id);
  const passes = await EventPass.find({ registrationId: { $in: regIds } });
  const passMap = new Map(
    passes.map((p) => [p.registrationId.toString(), p])
  );

  return registrations.map((reg) => {
    const json = typeof reg.toJSON === 'function' ? reg.toJSON() : { ...reg };
    const passDoc = passMap.get(reg._id.toString());
    json.passSummary = sanitizePassSummary(passDoc, json.participantCount);
    return json;
  });
}

export async function listStudentPasses(studentUser) {
  const email = studentUser.email.toLowerCase();
  const approvedRegs = await Registration.find({
    status: 'approved',
    $or: [
      { submittedBy: studentUser._id },
      { submittedByEmail: email },
      { 'participant.email': email },
      { 'teamLeader.email': email },
      { 'members.email': email },
    ],
  })
    .populate('eventId')
    .sort({ registeredAt: -1 });

  if (approvedRegs.length === 0) return [];

  const regIds = approvedRegs.map((r) => r._id);
  const passes = await EventPass.find({ registrationId: { $in: regIds } });
  const passMap = new Map(
    passes.map((p) => [p.registrationId.toString(), p])
  );

  const results = [];
  for (const reg of approvedRegs) {
    let passDoc = passMap.get(reg._id.toString());
    if (!passDoc) {
      passDoc = await ensureActivePassForRegistration(reg);
    }
    const eventDoc = reg.eventId;
    if (passDoc && eventDoc) {
      results.push(serializeStudentPass(passDoc, reg, eventDoc));
    }
  }

  return results;
}

export async function getPassForRegistration(idParam, requester) {
  const reg = await resolveRegistration(idParam);
  if (!reg) {
    throw new ApiError(404, 'Registration not found.');
  }

  const email = requester.email.toLowerCase();
  const isOwner =
    reg.submittedBy?.toString() === requester._id.toString() ||
    reg.submittedByEmail === email ||
    extractParticipantsFromRegistration(reg).some((p) => p.email === email);

  if (requester.role !== 'admin' && !isOwner) {
    throw new ApiError(403, 'You do not have permission to view this pass.');
  }

  if (reg.status !== 'approved') {
    throw new ApiError(
      400,
      `Digital passes are only available for approved registrations (current status: ${reg.status}).`
    );
  }

  const [eventDoc, passDoc] = await Promise.all([
    Event.findById(reg.eventId),
    EventPass.findOne({ registrationId: reg._id }),
  ]);

  if (!passDoc) {
    throw new ApiError(404, 'No pass has been issued for this registration yet.');
  }

  if (requester.role === 'admin') {
    return sanitizePassSummary(passDoc, reg.participantCount);
  }

  return serializeStudentPass(passDoc, reg, eventDoc);
}

export async function revokePassAdmin(idParam, adminUser, reason = '') {
  const reg = await resolveRegistration(idParam);
  if (!reg) {
    throw new ApiError(404, 'Registration not found.');
  }

  const pass = await EventPass.findOne({ registrationId: reg._id });
  if (!pass) {
    throw new ApiError(404, 'No pass exists for this registration.');
  }

  if (pass.status === 'revoked') {
    return sanitizePassSummary(pass, reg.participantCount);
  }

  pass.status = 'revoked';
  pass.revokedAt = new Date();
  pass.revokedBy = adminUser._id;
  pass.revokedReason =
    String(reason || '').trim() || 'Revoked by administrator';
  await pass.save();

  const event = await Event.findById(reg.eventId);
  await createAndDispatchNotification({
    userId: reg.submittedBy,
    type: 'pass',
    category: 'pass',
    title: 'Event Pass Revoked',
    message: `Pass ${pass.passCode} for "${event?.title || 'Event'}" was revoked. Contact organizers for assistance.`,
    actionUrl: '/student/passes',
    actionLabel: 'Open My Event Passes',
    relatedEventId: reg.eventId,
    relatedRegistrationId: reg._id,
    isCritical: true,
    eventDoc: event,
  });

  return sanitizePassSummary(pass, reg.participantCount);
}

export async function reissuePassAdmin(idParam, adminUser) {
  const reg = await resolveRegistration(idParam);
  if (!reg) {
    throw new ApiError(404, 'Registration not found.');
  }

  if (reg.status !== 'approved') {
    throw new ApiError(
      400,
      'Only approved registrations can be issued or reissued an event pass.'
    );
  }

  const rawToken = generateRawPassToken();
  const tokenHash = hashPassToken(rawToken);
  const encryptedToken = encryptPassToken(rawToken);

  let pass = await EventPass.findOne({ registrationId: reg._id });
  if (pass) {
    pass.tokenHash = tokenHash;
    pass.encryptedToken = encryptedToken;
    pass.status = 'active';
    pass.issuedAt = new Date();
    pass.issuedBy = adminUser._id;
    pass.usedAt = null;
    pass.revokedAt = null;
    pass.revokedBy = null;
    pass.revokedReason = '';
    pass.checkedInMembers = [];
    await pass.save();
  } else {
    const passCode = await generateUniquePassCode();
    pass = await EventPass.create({
      passCode,
      registrationId: reg._id,
      eventId: reg.eventId,
      submittedBy: reg.submittedBy,
      tokenHash,
      encryptedToken,
      status: 'active',
      issuedAt: new Date(),
      issuedBy: adminUser._id,
    });
  }

  const event = await Event.findById(reg.eventId);
  await createAndDispatchNotification({
    userId: reg.submittedBy,
    type: 'pass',
    category: 'pass',
    title: `Event Pass Reissued (${pass.passCode})`,
    message: `A fresh QR event pass (${pass.passCode}) for "${event?.title || 'Event'}" is now active.`,
    actionUrl: '/student/passes',
    actionLabel: 'View New Pass',
    relatedEventId: reg.eventId,
    relatedRegistrationId: reg._id,
    isCritical: true,
    eventDoc: event,
  });

  return sanitizePassSummary(pass, reg.participantCount);
}

export function canManageEventAttendance(actorUser, eventDoc) {
  if (!actorUser || !eventDoc) return false;
  if (actorUser.role === 'admin') return true;
  if (actorUser.role !== 'organizer') return false;

  const eventIdStr = eventDoc._id.toString();
  const managesExplicit =
    Array.isArray(actorUser.managedEventIds) &&
    actorUser.managedEventIds.some((id) => id.toString() === eventIdStr);
  const createdByUser =
    eventDoc.createdBy && eventDoc.createdBy.toString() === actorUser._id.toString();
  const matchesOrganizerName =
    eventDoc.organizer &&
    actorUser.name &&
    eventDoc.organizer.trim().toLowerCase() === actorUser.name.trim().toLowerCase();

  return Boolean(managesExplicit || createdByUser || matchesOrganizerName);
}

export function assertCanManageEventAttendance(actorUser, eventDoc) {
  if (!canManageEventAttendance(actorUser, eventDoc)) {
    throw new ApiError(
      403,
      'You are not authorized to manage or scan attendance for this event.'
    );
  }
}

export async function verifyAndCheckInPass(body = {}, actorUser) {
  let rawToken = String(body.qrToken || body.token || '').trim();
  if (rawToken.startsWith('EVTIFY-PASS:')) {
    rawToken = rawToken.slice('EVTIFY-PASS:'.length).trim();
  }

  if (!rawToken) {
    throw new ApiError(400, 'QR pass token is required for verification.');
  }

  const eventIdParam = String(body.eventId || '').trim();
  if (!eventIdParam) {
    throw new ApiError(400, 'Target event ID is required to validate pass.');
  }

  const targetEvent = await findEventByIdOrLegacy(eventIdParam);
  if (!targetEvent) {
    throw new ApiError(404, 'Selected verification event not found.');
  }

  assertCanManageEventAttendance(actorUser, targetEvent);

  const tokenHash = hashPassToken(rawToken);
  const pass = await EventPass.findOne({ tokenHash })
    .populate('eventId')
    .populate('registrationId');

  if (!pass) {
    throw new ApiError(
      404,
      'Invalid or unrecognized QR event pass. Entry denied.'
    );
  }

  if (pass.status === 'revoked') {
    await notifyAllAdmins({
      type: 'security',
      category: 'attendance',
      title: `Revoked Pass Scan Attempted (${targetEvent.title})`,
      message: `${actorUser.name} scanned a revoked pass (${pass.passCode}) at "${targetEvent.title}".`,
      actionUrl: '/admin/attendance',
      actionLabel: 'Review Attendance Logs',
      relatedEventId: targetEvent._id,
      isCritical: true,
      sendEmail: false,
    });
    throw new ApiError(
      403,
      `Pass revoked: ${pass.revokedReason || 'This pass has been revoked and cannot be used.'}`
    );
  }

  const passEvent = pass.eventId;
  if (!passEvent || passEvent._id.toString() !== targetEvent._id.toString()) {
    await notifyAllAdmins({
      type: 'attendance',
      category: 'attendance',
      title: `Wrong-Event Pass Scan (${targetEvent.title})`,
      message: `${actorUser.name} scanned pass ${pass.passCode} belonging to "${passEvent?.title || 'another event'}" at "${targetEvent.title}".`,
      actionUrl: '/admin/attendance',
      actionLabel: 'Review Attendance Logs',
      relatedEventId: targetEvent._id,
      isCritical: true,
      sendEmail: false,
    });
    throw new ApiError(
      403,
      `Event mismatch: this pass belongs to "${passEvent?.title || 'another event'}", not "${targetEvent.title}".`
    );
  }

  const reg = pass.registrationId;
  if (!reg || reg.status !== 'approved') {
    throw new ApiError(
      403,
      `Not approved: registration status is "${reg?.status || 'invalid'}". Only approved registrations are eligible for check-in.`
    );
  }

  if (pass.status === 'used') {
    throw new ApiError(
      409,
      'Already checked in: this event pass has already been used for entry.'
    );
  }

  const participants = extractParticipantsFromRegistration(reg);
  const checkedInMap = new Map(
    (pass.checkedInMembers || []).map((m) => [
      String(m.email || '').toLowerCase(),
      m,
    ])
  );

  const buildParticipantLists = (mapSource) => {
    const mapped = participants.map((p, idx) => {
      const email = String(p.email || '').toLowerCase();
      const entry = mapSource.get(email);
      return {
        name: p.name,
        email: p.email,
        usn: p.usn,
        department: p.department,
        academicYear: p.academicYear,
        isLeader: reg.registrationType === 'team' && idx === 0,
        checkedIn: Boolean(entry),
        checkedInAt: entry?.checkedInAt || null,
      };
    });
    return {
      participants: mapped,
      presentMembers: mapped.filter((m) => m.checkedIn),
      absentMembers: mapped.filter((m) => !m.checkedIn),
    };
  };

  const requestedEmail = String(body.memberEmail || '')
    .trim()
    .toLowerCase();

  // For team passes scanned without specifying an individual member (and without inspectOnly),
  // return team roster separately so arriving members are checked in individually rather than marking the whole team present.
  if (
    body.inspectOnly ||
    (reg.registrationType === 'team' && !requestedEmail && !body.checkInAll)
  ) {
    const lists = buildParticipantLists(checkedInMap);
    return {
      scanOutcome: 'requires_member_selection',
      requiresMemberSelection: reg.registrationType === 'team' && !body.inspectOnly,
      message:
        reg.registrationType === 'team'
          ? 'Team pass verified. Check in arriving team member(s) individually.'
          : 'Pass inspected successfully.',
      pass: sanitizePassSummary(pass, reg.participantCount),
      registrationId: reg.registrationCode,
      registrationType: reg.registrationType,
      teamName: reg.teamName || '',
      event: {
        id: targetEvent.id || targetEvent._id.toString(),
        title: targetEvent.title,
        date: targetEvent.date,
        time: targetEvent.time,
        venue: targetEvent.venue,
      },
      ...lists,
    };
  }

  let targets = [];
  if (reg.registrationType === 'team' && requestedEmail) {
    const matched = participants.find(
      (p) => String(p.email || '').toLowerCase() === requestedEmail
    );
    if (!matched) {
      throw new ApiError(
        400,
        'Selected participant does not belong to this team registration.'
      );
    }
    if (checkedInMap.has(requestedEmail)) {
      throw new ApiError(
        409,
        `Already checked in: ${matched.name} (${matched.email}) has already checked in for this event.`
      );
    }
    targets = [matched];
  } else {
    targets = participants.filter(
      (p) => !checkedInMap.has(String(p.email || '').toLowerCase())
    );
  }

  if (targets.length === 0) {
    throw new ApiError(
      409,
      'Already checked in: all participants on this pass are already present.'
    );
  }

  const now = new Date();
  const targetEmails = targets.map((t) => String(t.email || '').toLowerCase());
  const willCompletePass =
    checkedInMap.size + targets.length >= participants.length;

  // Atomic check-and-push on EventPass prevents simultaneous duplicate scans
  const newMemberEntries = targets.map((person) => ({
    name: person.name,
    email: String(person.email || '').toLowerCase(),
    usn: person.usn || '',
    checkedInAt: now,
    checkedInBy: actorUser._id,
  }));

  const atomicUpdate = {
    $push: {
      checkedInMembers: { $each: newMemberEntries },
    },
  };
  if (willCompletePass) {
    atomicUpdate.$set = {
      status: 'used',
      usedAt: now,
    };
  }

  const updatedPass = await EventPass.findOneAndUpdate(
    {
      _id: pass._id,
      status: 'active',
      'checkedInMembers.email': { $nin: targetEmails },
    },
    atomicUpdate,
    { new: true }
  );

  if (!updatedPass) {
    throw new ApiError(
      409,
      'Already checked in: duplicate attendance scan rejected.'
    );
  }

  for (const person of targets) {
    const email = String(person.email || '').toLowerCase();
    await Attendance.findOneAndUpdate(
      {
        eventId: targetEvent._id,
        registrationId: reg._id,
        participantEmail: email,
      },
      {
        $set: {
          eventId: targetEvent._id,
          registrationId: reg._id,
          registrationCode: reg.registrationCode,
          registrationType: reg.registrationType,
          teamName: reg.teamName || '',
          participantName: person.name,
          participantEmail: email,
          usn: person.usn || '',
          department: person.department || '',
          academicYear: person.academicYear || '',
          status: 'checked-in',
          method: 'qr_scan',
          reason: 'Verified via QR Pass Scan',
          checkedInAt: now,
          markedBy: actorUser._id,
          markedByName: actorUser.name,
          markedByRole: actorUser.role,
        },
        $push: {
          auditLog: {
            action: 'qr_check_in',
            status: 'checked-in',
            method: 'qr_scan',
            reason: 'Verified via QR Pass Scan',
            actorId: actorUser._id,
            actorName: actorUser.name,
            actorRole: actorUser.role,
            timestamp: now,
          },
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    checkedInMap.set(email, {
      name: person.name,
      email,
      usn: person.usn || '',
      checkedInAt: now,
      checkedInBy: actorUser._id,
    });

    await recordAttendanceEngagement({
      eventId: targetEvent._id,
      participantEmail: email,
    });
  }

  if (reg.registrationType === 'team') {
    await createAndDispatchNotification({
      userId: reg.submittedBy,
      type: 'team',
      category: 'team',
      title: `Team Check-In Updated (${reg.teamName || reg.registrationCode})`,
      message: `${targets.map((t) => t.name).join(', ')} checked in for "${targetEvent.title}" (${updatedPass.checkedInMembers.length}/${participants.length} checked in).`,
      actionUrl: '/student/passes',
      actionLabel: 'View Team Pass',
      relatedEventId: targetEvent._id,
      relatedRegistrationId: reg._id,
      isCritical: false,
      eventDoc: targetEvent,
      sendEmail: false,
    });
  }

  const lists = buildParticipantLists(checkedInMap);
  return {
    scanOutcome: 'checked_in',
    message:
      targets.length === 1
        ? `Checked in ${targets[0].name} (${updatedPass.checkedInMembers.length}/${participants.length}).`
        : `Checked in ${targets.length} participant(s) (${updatedPass.checkedInMembers.length}/${participants.length}).`,
    checkedInAt: now.toISOString(),
    markedBy: {
      id: actorUser._id.toString(),
      name: actorUser.name,
      role: actorUser.role,
    },
    pass: sanitizePassSummary(updatedPass, reg.participantCount),
    registrationId: reg.registrationCode,
    registrationType: reg.registrationType,
    teamName: reg.teamName || '',
    event: {
      id: targetEvent.id || targetEvent._id.toString(),
      title: targetEvent.title,
      date: targetEvent.date,
      time: targetEvent.time,
      venue: targetEvent.venue,
    },
    checkedInNow: targets.map((t) => ({ name: t.name, email: t.email })),
    ...lists,
  };
}
