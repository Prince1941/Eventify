import { ApiError } from '../middleware/errorMiddleware.js';
import { Attendance } from '../models/Attendance.js';
import { Event } from '../models/Event.js';
import { EventPass } from '../models/EventPass.js';
import { Registration } from '../models/Registration.js';
import { findEventByIdOrLegacy } from './eventService.js';
import { recordAuditLog } from './auditLogService.js';
import { recordAttendanceEngagement } from './gamificationService.js';
import { notifyAllAdmins } from './notificationService.js';
import {
  assertCanManageEventAttendance,
  canManageEventAttendance,
} from './passService.js';
import { findRegistrationByIdOrCode } from './registrationService.js';

const VALID_ATTENDANCE_STATUSES = ['present', 'absent', 'checked-in'];

function extractParticipants(reg) {
  if (reg.registrationType === 'team') {
    return [reg.teamLeader, ...(reg.members || [])].filter(Boolean);
  }
  return [reg.participant].filter(Boolean);
}

function isPresentStatus(status) {
  return status === 'present' || status === 'checked-in';
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function getPermittedEventsForActor(actorUser) {
  const allEvents = await Event.find().sort({ date: 1 });
  return allEvents.filter((evt) => canManageEventAttendance(actorUser, evt));
}

export async function getAttendanceDashboard(filters = {}, actorUser) {
  const permittedEvents = await getPermittedEventsForActor(actorUser);
  let targetEvents = permittedEvents;

  if (filters.eventId && filters.eventId !== 'All') {
    const requested = await findEventByIdOrLegacy(filters.eventId);
    if (!requested) {
      throw new ApiError(404, 'Event not found.');
    }
    assertCanManageEventAttendance(actorUser, requested);
    targetEvents = permittedEvents.filter(
      (evt) => evt._id.toString() === requested._id.toString()
    );
  }

  const eventIds = targetEvents.map((e) => e._id);
  const eventMap = new Map(targetEvents.map((e) => [e._id.toString(), e]));

  if (eventIds.length === 0) {
    return {
      events: permittedEvents,
      summary: {
        totalRegisteredParticipants: 0,
        presentParticipants: 0,
        absentParticipants: 0,
        attendancePercentage: 0,
      },
      rows: [],
    };
  }

  const [approvedRegs, records] = await Promise.all([
    Registration.find({
      eventId: { $in: eventIds },
      status: 'approved',
    }).sort({ registeredAt: -1 }),
    Attendance.find({ eventId: { $in: eventIds } }).sort({ checkedInAt: -1 }),
  ]);

  const recordMap = new Map();
  for (const rec of records) {
    recordMap.set(
      `${rec.registrationId.toString()}::${rec.participantEmail.toLowerCase()}`,
      rec
    );
  }

  const allRows = [];
  for (const reg of approvedRegs) {
    const eventDoc = eventMap.get(reg.eventId.toString());
    if (!eventDoc) continue;
    const participants = extractParticipants(reg);
    participants.forEach((p, idx) => {
      const email = String(p.email || '').toLowerCase();
      if (!email) return;
      const existing = recordMap.get(`${reg._id.toString()}::${email}`);
      allRows.push({
        eventId: eventDoc.id || eventDoc._id.toString(),
        eventMongoId: eventDoc._id.toString(),
        eventTitle: eventDoc.title,
        eventDate: eventDoc.date,
        registrationMongoId: reg._id.toString(),
        registrationId: reg.registrationCode,
        registrationStatus: reg.status,
        registrationType: reg.registrationType,
        teamName: reg.teamName || '',
        participantName: p.name,
        participantEmail: email,
        usn: p.usn || '',
        department: p.department || '',
        academicYear: p.academicYear || '',
        college: p.college || '',
        isLeader: reg.registrationType === 'team' && idx === 0,
        attendanceStatus: existing ? existing.status : 'unmarked',
        isPresent: existing ? isPresentStatus(existing.status) : false,
        method: existing ? existing.method : null,
        reason: existing ? existing.reason : '',
        checkedInAt:
          existing && isPresentStatus(existing.status)
            ? existing.checkedInAt
            : null,
        updatedAt: existing ? existing.updatedAt : null,
        markedByName: existing ? existing.markedByName : '',
        markedByRole: existing ? existing.markedByRole : '',
        auditLog: existing ? existing.auditLog || [] : [],
      });
    });
  }

  // Apply department / year / status / search filters
  const deptFilter = String(filters.department || '').trim();
  const yearFilter = String(filters.academicYear || filters.year || '').trim();
  const statusFilter = String(filters.status || '').trim().toLowerCase();
  const search = String(filters.search || '').trim().toLowerCase();

  const filteredRows = allRows.filter((row) => {
    if (deptFilter && deptFilter !== 'All' && row.department !== deptFilter) {
      return false;
    }
    if (yearFilter && yearFilter !== 'All' && row.academicYear !== yearFilter) {
      return false;
    }
    if (statusFilter && statusFilter !== 'all') {
      if (statusFilter === 'present' && !row.isPresent) return false;
      if (statusFilter === 'absent' && row.isPresent) return false;
      if (
        ['checked-in', 'unmarked', 'explicit_absent'].includes(statusFilter)
      ) {
        if (statusFilter === 'explicit_absent' && row.attendanceStatus !== 'absent')
          return false;
        if (statusFilter !== 'explicit_absent' && row.attendanceStatus !== statusFilter)
          return false;
      }
    }
    if (search) {
      const hay = [
        row.participantName,
        row.usn,
        row.participantEmail,
        row.registrationId,
        row.teamName,
        row.eventTitle,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  // Compute analytics over the selected event/filter scope
  const totalRegisteredParticipants = filteredRows.length;
  const presentParticipants = filteredRows.filter((r) => r.isPresent).length;
  const absentParticipants = totalRegisteredParticipants - presentParticipants;
  const attendancePercentage =
    totalRegisteredParticipants > 0
      ? Math.round((presentParticipants / totalRegisteredParticipants) * 1000) / 10
      : 0;

  return {
    events: permittedEvents,
    summary: {
      totalRegisteredParticipants,
      presentParticipants,
      absentParticipants,
      attendancePercentage,
    },
    rows: filteredRows,
  };
}

export async function exportAttendanceCsv(filters = {}, actorUser) {
  const { rows } = await getAttendanceDashboard(filters, actorUser);
  const headers = [
    'Event Name',
    'Event Date',
    'Registration ID',
    'Type',
    'Team Name',
    'Participant Name',
    'USN',
    'Email',
    'Department',
    'Academic Year',
    'Attendance Status',
    'Check-In Method',
    'Checked-In At',
    'Marked / Scanned By',
    'Audit Reason',
  ];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) =>
      [
        r.eventTitle,
        r.eventDate,
        r.registrationId,
        r.registrationType,
        r.teamName || 'N/A',
        r.participantName,
        r.usn || 'N/A',
        r.participantEmail,
        r.department || 'N/A',
        r.academicYear || 'N/A',
        r.isPresent ? r.attendanceStatus : 'absent',
        r.method || 'none',
        r.checkedInAt ? new Date(r.checkedInAt).toISOString() : '',
        r.markedByName ? `${r.markedByName} (${r.markedByRole || 'admin'})` : '',
        r.reason || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  return lines.join('\n');
}

export async function getEventAttendance(eventIdParam, actorUser) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }
  assertCanManageEventAttendance(actorUser, event);

  const [registrations, records] = await Promise.all([
    Registration.find({
      eventId: event._id,
      status: 'approved',
    }).sort({ registeredAt: -1 }),
    Attendance.find({ eventId: event._id }).sort({ checkedInAt: -1 }),
  ]);

  const recordMap = new Map();
  for (const rec of records) {
    recordMap.set(
      `${rec.registrationId.toString()}::${rec.participantEmail.toLowerCase()}`,
      rec
    );
  }

  const roster = [];
  for (const reg of registrations) {
    const participants = extractParticipants(reg);
    for (const p of participants) {
      const email = String(p.email || '').toLowerCase();
      if (!email) continue;
      const existing = recordMap.get(`${reg._id.toString()}::${email}`);
      roster.push({
        registrationMongoId: reg._id.toString(),
        registrationId: reg.registrationCode,
        registrationStatus: reg.status,
        registrationType: reg.registrationType,
        teamName: reg.teamName || '',
        participantName: p.name,
        participantEmail: email,
        usn: p.usn || '',
        department: p.department || '',
        academicYear: p.academicYear || '',
        attendanceStatus: existing ? existing.status : 'unmarked',
        method: existing ? existing.method : null,
        reason: existing ? existing.reason : '',
        markedByName: existing ? existing.markedByName : '',
        checkedInAt: existing ? existing.checkedInAt : null,
        auditLog: existing ? existing.auditLog || [] : [],
      });
    }
  }

  return {
    event,
    roster,
    records,
  };
}

export async function markAttendance(eventIdParam, body = {}, actorUser) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }
  assertCanManageEventAttendance(actorUser, event);

  const reg = await findRegistrationByIdOrCode(body.registrationId);
  if (!reg || reg.eventId.toString() !== event._id.toString()) {
    throw new ApiError(404, 'Registration not found for this event.');
  }

  if (reg.status !== 'approved') {
    throw new ApiError(
      403,
      `Registration is "${reg.status}". Only approved registrations can have attendance recorded.`
    );
  }

  const participantEmail = String(body.participantEmail || '')
    .trim()
    .toLowerCase();
  const status = String(body.status || 'present')
    .trim()
    .toLowerCase();

  if (!VALID_ATTENDANCE_STATUSES.includes(status)) {
    throw new ApiError(400, 'Invalid attendance status.');
  }

  const reason = String(body.reason || '').trim();
  if (reason.length < 3) {
    throw new ApiError(
      400,
      'An audit reason (at least 3 characters) is required when marking attendance manually.'
    );
  }

  const allParticipants = extractParticipants(reg);
  const matchedParticipant = allParticipants.find(
    (p) => String(p.email || '').toLowerCase() === participantEmail
  );

  if (!matchedParticipant) {
    throw new ApiError(400, 'Participant not found on this registration.');
  }

  const now = new Date();
  const record = await Attendance.findOneAndUpdate(
    {
      eventId: event._id,
      registrationId: reg._id,
      participantEmail,
    },
    {
      $set: {
        eventId: event._id,
        registrationId: reg._id,
        registrationCode: reg.registrationCode,
        registrationType: reg.registrationType,
        teamName: reg.teamName || '',
        participantName: matchedParticipant.name,
        participantEmail,
        usn: matchedParticipant.usn || '',
        department: matchedParticipant.department || '',
        academicYear: matchedParticipant.academicYear || '',
        status,
        method: 'manual',
        reason,
        checkedInAt: now,
        markedBy: actorUser._id,
        markedByName: actorUser.name,
        markedByRole: actorUser.role,
      },
      $push: {
        auditLog: {
          action: 'manual_mark',
          status,
          method: 'manual',
          reason,
          actorId: actorUser._id,
          actorName: actorUser.name,
          actorRole: actorUser.role,
          timestamp: now,
        },
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  // Sync EventPass check-in tracking cleanly (respecting revoked passes)
  const pass = await EventPass.findOne({ registrationId: reg._id });
  if (pass && pass.status !== 'revoked') {
    const map = new Map(
      (pass.checkedInMembers || []).map((m) => [
        String(m.email || '').toLowerCase(),
        m,
      ])
    );
    if (isPresentStatus(status)) {
      if (!map.has(participantEmail)) {
        map.set(participantEmail, {
          name: matchedParticipant.name,
          email: participantEmail,
          usn: matchedParticipant.usn || '',
          checkedInAt: now,
          checkedInBy: actorUser._id,
        });
      }
    } else {
      map.delete(participantEmail);
    }

    const updatedMembers = Array.from(map.values());
    const allChecked = updatedMembers.length >= allParticipants.length;
    pass.checkedInMembers = updatedMembers;
    pass.status = allChecked ? 'used' : 'active';
    pass.usedAt = allChecked ? now : null;
    await pass.save();
  }

  if (isPresentStatus(status)) {
    await recordAttendanceEngagement({
      eventId: event._id,
      participantEmail,
    });
  }

  // Record audit notification for admins when manual attendance override is performed
  await notifyAllAdmins({
    type: 'attendance',
    category: 'attendance',
    title: 'Manual Attendance Audit Recorded',
    message: `${actorUser.name} manually marked ${matchedParticipant.name} (${reg.registrationCode}) as "${status}" for "${event.title}". Reason: ${reason}`,
    actionUrl: '/admin/attendance',
    actionLabel: 'Open Attendance Dashboard',
    relatedEventId: event._id,
    relatedRegistrationId: reg._id,
    isCritical: true,
    sendEmail: false,
  });

  await recordAuditLog({
    actor: actorUser,
    actionType: 'ATTENDANCE_CORRECTED',
    targetType: 'attendance',
    targetId: record._id.toString(),
    outcome: 'success',
    reason,
    after: { eventId: event._id.toString(), participantEmail, status, method: 'manual' },
  });

  return record;
}
