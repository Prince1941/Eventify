import crypto from 'node:crypto';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Attendance } from '../models/Attendance.js';
import { Certificate } from '../models/Certificate.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { VolunteerApplication } from '../models/VolunteerApplication.js';
import { generateCertificatePdfBuffer } from './certificatePdfService.js';
import { findEventByIdOrLegacy } from './eventService.js';
import { recordAuditLog } from './auditLogService.js';
import { createAndDispatchNotification } from './notificationService.js';
import { findRegistrationByIdOrCode } from './registrationService.js';

const VALID_ATTENDANCE_STATUSES = ['present', 'checked-in'];

async function generateCertificateCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 12; i += 1) {
    const code = `CERT-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await Certificate.exists({ certificateCode: code });
    if (!exists) return code;
  }
  return `CERT-${year}-${Date.now().toString().slice(-6)}`;
}

function extractParticipants(reg) {
  if (reg.registrationType === 'team') {
    return [reg.teamLeader, ...(reg.members || [])].filter(Boolean);
  }
  return [reg.participant].filter(Boolean);
}

async function resolveCertificateByIdOrCode(idParam) {
  if (!idParam) return null;
  if (/^[a-f\d]{24}$/i.test(idParam)) {
    const byId = await Certificate.findById(idParam);
    if (byId) return byId;
  }
  return Certificate.findOne({ certificateCode: idParam });
}

export async function listStudentCertificates(user) {
  const email = user.email.toLowerCase();
  return Certificate.find({
    $or: [{ userId: user._id }, { recipientEmail: email }],
  })
    .populate('eventId')
    .sort({ issuedAt: -1 });
}

export async function listEventCertificates(eventIdParam) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  return Certificate.find({ eventId: event._id }).sort({ issuedAt: -1 });
}

/**
 * Admin view of all approved participants for an event alongside their live
 * attendance status, eligibility boolean, certificate status, and audit history.
 */
export async function getEventCertificateOverview(eventIdParam) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const [approvedRegs, attendanceRecords, certificates] = await Promise.all([
    Registration.find({ eventId: event._id, status: 'approved' }).sort({
      registeredAt: -1,
    }),
    Attendance.find({ eventId: event._id }),
    Certificate.find({ eventId: event._id }).sort({ issuedAt: -1 }),
  ]);

  const attMap = new Map(
    attendanceRecords.map((a) => [
      `${a.registrationId.toString()}::${a.participantEmail.toLowerCase()}`,
      a,
    ])
  );
  const certMap = new Map(
    certificates.map((c) => [c.recipientEmail.toLowerCase(), c])
  );

  const participants = [];
  for (const reg of approvedRegs) {
    const members = extractParticipants(reg);
    members.forEach((person, idx) => {
      const email = String(person.email || '').toLowerCase();
      if (!email) return;
      const att = attMap.get(`${reg._id.toString()}::${email}`);
      const cert = certMap.get(email);
      const attended = Boolean(
        att && VALID_ATTENDANCE_STATUSES.includes(att.status)
      );

      participants.push({
        registrationMongoId: reg._id.toString(),
        registrationId: reg.registrationCode,
        registrationType: reg.registrationType,
        teamName: reg.teamName || '',
        isLeader: reg.registrationType === 'team' && idx === 0,
        participantName: person.name,
        participantEmail: email,
        usn: person.usn || '',
        department: person.department || '',
        academicYear: person.academicYear || '',
        attendanceStatus: att ? att.status : 'unmarked',
        attended,
        eligible: attended,
        certificate: cert || null,
      });
    });
  }

  const history = certificates
    .flatMap((cert) =>
      (cert.history || []).map((entry) => ({
        ...entry.toObject(),
        recipientName: cert.recipientName,
        recipientEmail: cert.recipientEmail,
        currentStatus: cert.status,
      }))
    )
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return {
    event,
    participants,
    certificates,
    history,
    summary: {
      totalApproved: participants.length,
      eligibleAttended: participants.filter((p) => p.attended).length,
      issuedActive: certificates.filter((c) => c.status === 'active').length,
      revokedCount: certificates.filter((c) => c.status === 'revoked').length,
    },
  };
}

/**
 * Issue a certificate (or per-member certificates for an approved team) checking:
 *  1) Approved registration
 *  2) Valid attendance record (present / checked-in), unless admin authorizes a
 *     logged manual exception with a reason
 *  3) Duplicate prevention (409 if active certificate already exists)
 */
export async function issueCertificate(eventIdParam, body = {}, adminUser) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const reg = await findRegistrationByIdOrCode(body.registrationId);
  if (!reg || reg.eventId.toString() !== event._id.toString()) {
    throw new ApiError(404, 'Registration not found for this event.');
  }

  if (reg.status !== 'approved') {
    throw new ApiError(
      403,
      `Ineligible: registration status is "${reg.status}". Only approved registrations can receive certificates.`
    );
  }

  const participants = extractParticipants(reg);
  const targetEmail = String(body.recipientEmail || '')
    .trim()
    .toLowerCase();

  const targets = body.issueAll
    ? participants
    : participants.filter(
        (p) => String(p.email || '').toLowerCase() === targetEmail
      );

  if (targets.length === 0) {
    throw new ApiError(400, 'Matching participant not found on registration.');
  }

  const manualException = Boolean(body.manualException);
  const exceptionReason = String(body.exceptionReason || '').trim();
  if (manualException && exceptionReason.length < 5) {
    throw new ApiError(
      400,
      'An exception reason (at least 5 characters) is required when manually authorizing a certificate without attendance.'
    );
  }

  const attendanceRecords = await Attendance.find({
    eventId: event._id,
    registrationId: reg._id,
  });
  const attMap = new Map(
    attendanceRecords.map((a) => [a.participantEmail.toLowerCase(), a])
  );

  const title =
    String(body.title || '').trim() ||
    `Certificate of Participation — ${event.title}`;
  const signatoryName =
    String(body.signatoryName || '').trim() || 'Dr. Meera Nair';
  const signatoryTitle =
    String(body.signatoryTitle || '').trim() ||
    'Dean of Student Affairs & Events';
  const institutionName =
    String(body.institutionName || '').trim() ||
    'Eventify Institute of Technology';

  const issued = [];
  const skippedIneligible = [];
  const skippedDuplicates = [];

  for (const person of targets) {
    const email = String(person.email || '').toLowerCase();
    const att = attMap.get(email);
    const hasValidAttendance = Boolean(
      att && VALID_ATTENDANCE_STATUSES.includes(att.status)
    );

    if (!hasValidAttendance && !manualException) {
      if (!body.issueAll) {
        throw new ApiError(
          403,
          `Ineligible: ${person.name} (${email}) has no valid attendance record for "${event.title}". Mark attendance first or authorize a manual exception with a reason.`
        );
      }
      skippedIneligible.push({ email, name: person.name, reason: 'No valid attendance' });
      continue;
    }

    const existing = await Certificate.findOne({
      eventId: event._id,
      recipientEmail: email,
      certificateCategory: 'participant',
    });

    if (existing) {
      if (!body.issueAll) {
        throw new ApiError(
          409,
          `Duplicate blocked: certificate ${existing.certificateCode} already exists for ${person.name} (${email}). Use Reissue if needed.`
        );
      }
      skippedDuplicates.push({
        email,
        name: person.name,
        certificateCode: existing.certificateCode,
      });
      continue;
    }

    const matchedUser = await User.findOne({ email }).select('_id');
    const certificateCode = await generateCertificateCode();
    const now = new Date();

    const historyEntries = [];
    if (manualException && !hasValidAttendance) {
      historyEntries.push({
        action: 'exception_authorized',
        actorId: adminUser._id,
        actorName: adminUser.name,
        reason: exceptionReason,
        certificateCode,
        timestamp: now,
      });
    }
    historyEntries.push({
      action: 'issued',
      actorId: adminUser._id,
      actorName: adminUser.name,
      reason:
        manualException && !hasValidAttendance
          ? `Manual exception: ${exceptionReason}`
          : 'Verified attendance eligibility',
      certificateCode,
      timestamp: now,
    });

    const cert = await Certificate.create({
      certificateCode,
      eventId: event._id,
      registrationId: reg._id,
      registrationCode: reg.registrationCode,
      teamName: reg.teamName || '',
      userId: matchedUser ? matchedUser._id : null,
      recipientName: person.name,
      recipientEmail: email,
      usn: person.usn || '',
      title,
      organizerName: event.organizer,
      institutionName,
      signatoryName,
      signatoryTitle,
      status: 'active',
      manualException: manualException && !hasValidAttendance,
      exceptionReason:
        manualException && !hasValidAttendance ? exceptionReason : '',
      issuedAt: now,
      issuedBy: adminUser._id,
      issuedByName: adminUser.name,
      history: historyEntries,
    });

    if (matchedUser) {
      await createAndDispatchNotification({
        userId: matchedUser._id,
        type: 'certificate',
        category: 'certificate',
        title: `Certificate Issued (${certificateCode})`,
        message: `Your verified certificate (${certificateCode}) for "${event.title}" is now ready to preview and download as PDF.`,
        actionUrl: '/student/certificates',
        actionLabel: 'View My Certificates',
        relatedEventId: event._id,
        relatedRegistrationId: reg._id,
        eventKey: `certificate:${cert._id.toString()}`,
        isCritical: false,
        eventDoc: event,
      });
    }

    issued.push(cert);
    await recordAuditLog({
      actor: adminUser,
      actionType: 'CERTIFICATE_GENERATED',
      targetType: 'certificate',
      targetId: cert._id.toString(),
      outcome: 'success',
      after: { certificateCode, certificateCategory: 'participant', manualException: cert.manualException },
    });
  }

  if (body.issueAll && targets.length > 0 && issued.length === 0 && skippedDuplicates.length === 0) {
    throw new ApiError(
      403,
      'No team members had valid attendance records to issue certificates.'
    );
  }

  if (body.issueAll) {
    return {
      issuedCount: issued.length,
      skippedDuplicatesCount: skippedDuplicates.length,
      skippedIneligibleCount: skippedIneligible.length,
      issued,
      skippedDuplicates,
      skippedIneligible,
    };
  }

  return issued[0];
}

/**
 * Bulk generate certificates for every eligible attended participant in an event
 * without creating duplicates or issuing to non-attending students.
 */
export async function bulkIssueEventCertificates(eventIdParam, body = {}, adminUser) {
  const overview = await getEventCertificateOverview(eventIdParam);
  const { event } = overview;

  const title =
    String(body.title || '').trim() ||
    `Certificate of Participation — ${event.title}`;
  const signatoryName =
    String(body.signatoryName || '').trim() || 'Dr. Meera Nair';
  const signatoryTitle =
    String(body.signatoryTitle || '').trim() ||
    'Dean of Student Affairs & Events';
  const institutionName =
    String(body.institutionName || '').trim() ||
    'Eventify Institute of Technology';

  const toCreate = [];
  let skippedDuplicates = 0;
  let skippedIneligible = 0;

  const eligibleRows = overview.participants.filter((row) => {
    if (!row.attended) {
      skippedIneligible += 1;
      return false;
    }
    if (row.certificate) {
      skippedDuplicates += 1;
      return false;
    }
    return true;
  });

  if (eligibleRows.length === 0) {
    return {
      issuedCount: 0,
      skippedDuplicatesCount: skippedDuplicates,
      skippedIneligibleCount: skippedIneligible,
      issued: [],
    };
  }

  const emails = eligibleRows.map((r) => r.participantEmail);
  const users = await User.find({ email: { $in: emails } }).select('_id email');
  const userByEmail = new Map(
    users.map((u) => [u.email.toLowerCase(), u._id])
  );

  const usedCodes = new Set();
  const now = new Date();

  for (const row of eligibleRows) {
    let code = await generateCertificateCode();
    while (usedCodes.has(code)) {
      code = await generateCertificateCode();
    }
    usedCodes.add(code);

    toCreate.push({
      certificateCode: code,
      eventId: event._id,
      registrationId: row.registrationMongoId,
      registrationCode: row.registrationId,
      teamName: row.teamName || '',
      userId: userByEmail.get(row.participantEmail) || null,
      recipientName: row.participantName,
      recipientEmail: row.participantEmail,
      usn: row.usn || '',
      title,
      organizerName: event.organizer,
      institutionName,
      signatoryName,
      signatoryTitle,
      status: 'active',
      manualException: false,
      exceptionReason: '',
      issuedAt: now,
      issuedBy: adminUser._id,
      issuedByName: adminUser.name,
      history: [
        {
          action: 'issued',
          actorId: adminUser._id,
          actorName: adminUser.name,
          reason: 'Bulk generation for verified attended participants',
          certificateCode: code,
          timestamp: now,
        },
      ],
    });
  }

  const created = await Certificate.insertMany(toCreate, { ordered: false });

  for (const cert of created) {
    if (cert.userId) {
      await createAndDispatchNotification({
        userId: cert.userId,
        type: 'certificate',
        category: 'certificate',
        title: `Certificate Issued (${cert.certificateCode})`,
        message: `Your verified certificate (${cert.certificateCode}) for "${event.title}" is now ready.`,
        actionUrl: '/student/certificates',
        actionLabel: 'View My Certificates',
        relatedEventId: event._id,
        relatedRegistrationId: cert.registrationId,
        eventKey: `certificate:${cert._id.toString()}`,
        isCritical: false,
        eventDoc: event,
      });
    }
  }

  return {
    issuedCount: created.length,
    skippedDuplicatesCount: skippedDuplicates,
    skippedIneligibleCount: skippedIneligible,
    issued: created,
  };
}

export async function revokeCertificate(certificateIdParam, body = {}, adminUser) {
  const cert = await resolveCertificateByIdOrCode(certificateIdParam);
  if (!cert) {
    throw new ApiError(404, 'Certificate not found.');
  }

  const reason = String(body.reason || '').trim();
  if (reason.length < 3) {
    throw new ApiError(
      400,
      'A revocation reason (at least 3 characters) is required to revoke a certificate.'
    );
  }

  if (cert.status === 'revoked') {
    return cert;
  }

  const now = new Date();
  cert.status = 'revoked';
  cert.revokedAt = now;
  cert.revokedBy = adminUser._id;
  cert.revokedReason = reason;
  cert.history.push({
    action: 'revoked',
    actorId: adminUser._id,
    actorName: adminUser.name,
    reason,
    certificateCode: cert.certificateCode,
    timestamp: now,
  });
  await cert.save();

  await recordAuditLog({
    actor: adminUser,
    actionType: 'CERTIFICATE_REVOKED',
    targetType: 'certificate',
    targetId: cert._id.toString(),
    outcome: 'success',
    reason,
    before: { status: 'active' },
    after: { status: 'revoked', certificateCode: cert.certificateCode },
  });

  if (cert.userId) {
    const event = await Event.findById(cert.eventId);
    await createAndDispatchNotification({
      userId: cert.userId,
      type: 'security',
      category: 'security',
      title: `Certificate Revoked (${cert.certificateCode})`,
      message: `Your certificate ${cert.certificateCode} for "${event?.title || 'Event'}" was revoked. Reason: ${reason}`,
      actionUrl: '/student/certificates',
      actionLabel: 'View Certificates',
      relatedEventId: cert.eventId,
      relatedRegistrationId: cert.registrationId,
      isCritical: true,
      eventDoc: event,
    });
  }

  return cert;
}

export async function reissueCertificate(certificateIdParam, body = {}, adminUser) {
  const cert = await resolveCertificateByIdOrCode(certificateIdParam);
  if (!cert) {
    throw new ApiError(404, 'Certificate not found.');
  }

  const event = await Event.findById(cert.eventId);

  if (cert.certificateCategory === 'volunteer') {
    const volApp = await VolunteerApplication.findById(
      cert.volunteerApplicationId
    );
    if (!volApp || !volApp.completionVerified || volApp.status !== 'completed') {
      throw new ApiError(
        403,
        'Cannot reissue volunteer certificate because completion is not verified.'
      );
    }
  } else {
    const [reg, att] = await Promise.all([
      Registration.findById(cert.registrationId),
      Attendance.findOne({
        eventId: cert.eventId,
        registrationId: cert.registrationId,
        participantEmail: cert.recipientEmail.toLowerCase(),
      }),
    ]);

    if (!reg || reg.status !== 'approved') {
      throw new ApiError(
        403,
        'Cannot reissue certificate because the registration is not approved.'
      );
    }

    const attended = Boolean(att && VALID_ATTENDANCE_STATUSES.includes(att.status));
    const manualException = Boolean(
      body.manualException || cert.manualException
    );

    if (!attended && !manualException) {
      throw new ApiError(
        403,
        'Participant has no valid attendance record. Mark attendance or authorize a manual exception.'
      );
    }
  }

  const reason =
    String(body.reason || body.exceptionReason || '').trim() ||
    'Certificate reissued by administrator';

  const newCode = await generateCertificateCode();
  const now = new Date();

  cert.certificateCode = newCode;
  if (body.title) cert.title = String(body.title).trim();
  cert.status = 'active';
  cert.revokedAt = null;
  cert.revokedBy = null;
  cert.revokedReason = '';
  cert.issuedAt = now;
  cert.issuedBy = adminUser._id;
  cert.issuedByName = adminUser.name;
  cert.history.push({
    action: 'reissued',
    actorId: adminUser._id,
    actorName: adminUser.name,
    reason,
    certificateCode: newCode,
    timestamp: now,
  });
  await cert.save();

  await recordAuditLog({
    actor: adminUser,
    actionType: 'CERTIFICATE_REISSUED',
    targetType: 'certificate',
    targetId: cert._id.toString(),
    outcome: 'success',
    reason,
    after: { certificateCode: newCode, status: 'active' },
  });

  if (cert.userId) {
    await createAndDispatchNotification({
      userId: cert.userId,
      type: 'certificate',
      category: 'certificate',
      title: `Certificate Reissued (${newCode})`,
      message: `A reissued certificate (${newCode}) for "${event?.title || 'Event'}" is now active.`,
      actionUrl: '/student/certificates',
      actionLabel: 'View My Certificates',
      relatedEventId: cert.eventId,
      relatedRegistrationId: cert.registrationId,
      isCritical: false,
      eventDoc: event,
    });
  }

  return cert;
}

export async function getAuthorizedCertificatePdf(certificateIdParam, requester) {
  const cert = await resolveCertificateByIdOrCode(certificateIdParam);
  if (!cert) {
    throw new ApiError(404, 'Certificate not found.');
  }

  const email = requester.email.toLowerCase();
  const isOwner =
    (cert.userId && cert.userId.toString() === requester._id.toString()) ||
    cert.recipientEmail === email;

  if (requester.role !== 'admin' && !isOwner) {
    throw new ApiError(
      403,
      'You do not have permission to download this certificate.'
    );
  }

  if (cert.status === 'revoked') {
    throw new ApiError(
      403,
      'This certificate has been revoked and cannot be downloaded.'
    );
  }

  const event = await Event.findById(cert.eventId);
  const pdfBuffer = await generateCertificatePdfBuffer(cert, event);

  return {
    certificate: cert,
    filename: `${cert.certificateCode}.pdf`,
    pdfBuffer,
  };
}

/**
 * Public certificate verification endpoint: returns minimum non-sensitive info
 * only (never exposes email, USN, phone, or internal user IDs).
 */
export async function verifyCertificatePublic(certificateCodeParam) {
  const code = String(certificateCodeParam || '').trim();
  if (!code) {
    throw new ApiError(400, 'Certificate ID is required.');
  }

  const cert = await Certificate.findOne({ certificateCode: code }).populate(
    'eventId'
  );
  if (!cert) {
    throw new ApiError(
      404,
      `Certificate "${code}" was not found in the Eventify registry.`
    );
  }

  const eventDoc = cert.eventId;
  return {
    valid: cert.status === 'active',
    status: cert.status,
    certificateCode: cert.certificateCode,
    certificateCategory: cert.certificateCategory || 'participant',
    volunteerRole: cert.volunteerRole || '',
    title: cert.title,
    recipientName: cert.recipientName,
    eventTitle: eventDoc?.title || 'Campus Event',
    eventDate: eventDoc?.date || '',
    organizerName: cert.organizerName || eventDoc?.organizer || '',
    institutionName: cert.institutionName || 'Eventify Institute of Technology',
    signatoryName: cert.signatoryName || 'Dr. Meera Nair',
    issuedAt: cert.issuedAt,
    revokedAt: cert.status === 'revoked' ? cert.revokedAt : null,
    revokedReason: cert.status === 'revoked' ? cert.revokedReason : null,
  };
}
