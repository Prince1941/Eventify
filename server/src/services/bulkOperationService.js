import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Announcement } from '../models/Announcement.js';
import { Attendance } from '../models/Attendance.js';
import { BulkJob } from '../models/BulkJob.js';
import { Event } from '../models/Event.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { updateAnnouncement } from './announcementService.js';
import { recordAuditLog } from './auditLogService.js';
import { issueCertificate } from './certificateService.js';
import { createAndDispatchNotification } from './notificationService.js';
import {
  findRegistrationByIdOrCode,
  updateRegistrationStatusAdmin,
} from './registrationService.js';
import { assignVolunteerShift } from './volunteerService.js';

const BACKGROUND_THRESHOLD = 10;

async function generateJobCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 8; i += 1) {
    const code = `BULK-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await BulkJob.exists({ jobCode: code });
    if (!exists) return code;
  }
  return `BULK-${year}-${Date.now().toString().slice(-6)}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function extractParticipants(reg) {
  if (reg.registrationType === 'team') {
    return [reg.teamLeader, ...(reg.members || [])].filter(Boolean);
  }
  return [reg.participant].filter(Boolean);
}

async function processSingleBulkItem(operationType, itemId, payload, adminUser, jobCode) {
  if (operationType === 'approve_registrations') {
    const existing = await findRegistrationByIdOrCode(itemId);
    if (!existing) throw new ApiError(404, 'Registration not found.');
    if (existing.status === 'approved') {
      return {
        status: 'skipped',
        label: existing.registrationCode || String(itemId),
        message: 'Already approved.',
      };
    }
    const event = await Event.findById(existing.eventId).select('status');
    if (event?.status === 'Cancelled') {
      throw new ApiError(400, 'Cannot approve registration for a cancelled event.');
    }
    const updated = await updateRegistrationStatusAdmin(
      itemId,
      'approved',
      adminUser
    );
    return {
      status: 'success',
      label: updated.registrationCode || String(itemId),
      message: 'Approved and active pass ensured.',
    };
  }

  if (operationType === 'reject_registrations') {
    const existing = await findRegistrationByIdOrCode(itemId);
    if (!existing) throw new ApiError(404, 'Registration not found.');
    if (existing.status === 'rejected') {
      return {
        status: 'skipped',
        label: existing.registrationCode || String(itemId),
        message: 'Already rejected.',
      };
    }
    const updated = await updateRegistrationStatusAdmin(
      itemId,
      'rejected',
      adminUser
    );
    return {
      status: 'success',
      label: updated.registrationCode || String(itemId),
      message: 'Rejected and seats freed.',
    };
  }

  if (operationType === 'cancel_registrations') {
    const reg = await findRegistrationByIdOrCode(itemId);
    if (!reg) throw new ApiError(404, 'Registration not found.');
    const hasAttendance = await Attendance.exists({
      registrationId: reg._id,
      status: { $in: ['present', 'checked-in'] },
    });
    if (hasAttendance) {
      throw new ApiError(
        409,
        'Cannot cancel registration: participant already has verified attendance.'
      );
    }
    const updated = await updateRegistrationStatusAdmin(
      itemId,
      'cancelled',
      adminUser
    );
    return {
      status: 'success',
      label: updated.registrationCode || String(itemId),
      message: 'Cancelled and waitlist triggered.',
    };
  }

  if (operationType === 'notify_participants') {
    const title = String(payload.title || '').trim();
    const message = String(payload.message || '').trim();
    if (title.length < 3 || message.length < 5) {
      throw new ApiError(
        400,
        'Notification title (min 3 chars) and message (min 5 chars) are required.'
      );
    }

    const reg = await findRegistrationByIdOrCode(itemId);
    if (!reg) throw new ApiError(404, 'Registration not found.');
    if (!['approved', 'pending'].includes(reg.status)) {
      return {
        status: 'skipped',
        label: reg.registrationCode,
        message: `Skipped inactive registration (${reg.status}).`,
      };
    }

    const emails = extractParticipants(reg)
      .map((p) => String(p.email || '').trim().toLowerCase())
      .filter(Boolean);
    const matchedUsers = await User.find({
      $or: [
        ...(reg.submittedBy ? [{ _id: reg.submittedBy }] : []),
        ...(emails.length > 0 ? [{ email: { $in: emails } }] : []),
      ],
    }).select('_id email');

    const dedupBatchKey = String(payload.dedupKey || jobCode).trim();
    let notified = 0;

    for (const u of matchedUsers) {
      const notif = await createAndDispatchNotification({
        userId: u._id,
        type: 'announcement',
        category: 'event_update',
        title,
        message,
        actionUrl: `/events/${reg.eventId.toString()}`,
        actionLabel: 'View Event',
        relatedEventId: reg.eventId,
        relatedRegistrationId: reg._id,
        eventKey: `bulk_notif:${dedupBatchKey}:${reg._id.toString()}`,
        isCritical: false,
        sendEmail: Boolean(payload.sendEmail),
      });
      if (notif) notified += 1;
    }

    return {
      status: notified > 0 ? 'success' : 'skipped',
      label: reg.registrationCode,
      message:
        notified > 0
          ? `Dispatched to ${notified} linked user account(s).`
          : 'No matching Eventify student accounts found.',
    };
  }

  if (operationType === 'generate_certificates') {
    const reg = await findRegistrationByIdOrCode(itemId);
    if (!reg) throw new ApiError(404, 'Registration not found.');
    if (reg.status !== 'approved') {
      throw new ApiError(
        403,
        `Ineligible registration status "${reg.status}" (must be approved).`
      );
    }
    const event = await Event.findById(reg.eventId);
    if (!event) throw new ApiError(404, 'Event not found.');

    const res = await issueCertificate(
      event._id.toString(),
      {
        registrationId: reg._id.toString(),
        issueAll: true,
        title: payload.certificateTitle || undefined,
      },
      adminUser
    );

    if (res.issuedCount === 0 && res.skippedDuplicatesCount > 0) {
      return {
        status: 'skipped',
        label: reg.registrationCode,
        message: 'Duplicate certificates skipped (already issued).',
      };
    }

    return {
      status: 'success',
      label: reg.registrationCode,
      message: `Issued ${res.issuedCount} certificate(s) (${res.skippedDuplicatesCount} dup skipped, ${res.skippedIneligibleCount} unverified).`,
    };
  }

  if (operationType === 'assign_volunteer_shifts') {
    const app = await assignVolunteerShift(
      itemId,
      {
        shiftName: payload.shiftName,
        shiftDate: payload.shiftDate,
        shiftTime: payload.shiftTime,
        note: payload.note || 'Bulk shift assignment',
      },
      adminUser
    );
    return {
      status: 'success',
      label: app.applicationCode || String(itemId),
      message: `Assigned "${app.assignedShiftName}".`,
    };
  }

  if (operationType === 'publish_announcements') {
    const existing = await Announcement.findById(itemId);
    if (!existing) throw new ApiError(404, 'Announcement not found.');
    if (existing.status === 'published') {
      return {
        status: 'skipped',
        label: existing.title,
        message: 'Announcement is already published.',
      };
    }
    const updated = await updateAnnouncement(itemId, { status: 'published' });
    return {
      status: 'success',
      label: updated.title,
      message: 'Announcement published and targeted notifications queued.',
    };
  }

  throw new ApiError(400, `Unsupported bulk operation "${operationType}".`);
}

async function runBulkJobExecution(jobId, adminUser) {
  const job = await BulkJob.findById(jobId);
  if (!job) return null;

  job.status = 'processing';
  job.startedAt = new Date();
  await job.save();

  const ids = Array.isArray(job.payloadSnapshot?.ids)
    ? job.payloadSnapshot.ids
    : [];
  const results = [];
  let successCount = 0;
  let skippedCount = 0;
  let failureCount = 0;

  for (const rawId of ids) {
    const idStr = String(rawId);
    try {
      const outcome = await processSingleBulkItem(
        job.operationType,
        idStr,
        job.payloadSnapshot,
        adminUser,
        job.jobCode
      );
      if (outcome.status === 'success') successCount += 1;
      else skippedCount += 1;
      results.push({ id: idStr, ...outcome });
    } catch (err) {
      failureCount += 1;
      results.push({
        id: idStr,
        label: idStr,
        status: 'failed',
        message: err?.message || 'Validation or processing failed.',
      });
    }
  }

  job.processedCount = ids.length;
  job.successCount = successCount;
  job.skippedCount = skippedCount;
  job.failureCount = failureCount;
  job.results = results;
  job.completedAt = new Date();
  job.status =
    failureCount === 0
      ? 'completed'
      : successCount > 0 || skippedCount > 0
        ? 'partial_failure'
        : 'failed';
  await job.save();

  await recordAuditLog({
    actor: adminUser,
    actionType: 'BULK_OPERATION_COMPLETED',
    targetType: 'bulk_job',
    targetId: job._id.toString(),
    outcome:
      job.status === 'completed'
        ? 'success'
        : job.status === 'partial_failure'
          ? 'partial'
          : 'failure',
    reason: `${job.operationType} (${successCount} ok, ${skippedCount} skipped, ${failureCount} failed)`,
    after: {
      jobCode: job.jobCode,
      operationType: job.operationType,
      totalRecords: job.totalRecords,
      successCount,
      skippedCount,
      failureCount,
      status: job.status,
    },
  });

  return job;
}

export async function startBulkOperation(body = {}, adminUser) {
  if (body.confirmBulk !== true) {
    throw new ApiError(
      400,
      'Explicit confirmation (confirmBulk: true) is required to run bulk operations.'
    );
  }

  const operationType = String(body.operationType || '').trim();
  const validOps = [
    'approve_registrations',
    'reject_registrations',
    'cancel_registrations',
    'notify_participants',
    'generate_certificates',
    'assign_volunteer_shifts',
    'publish_announcements',
  ];
  if (!validOps.includes(operationType)) {
    throw new ApiError(400, 'Invalid bulk operationType.');
  }

  const rawIds = Array.isArray(body.ids) ? body.ids : [];
  const uniqueIds = Array.from(
    new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    throw new ApiError(400, 'Select at least one record ID before running bulk operation.');
  }
  if (uniqueIds.length > 200) {
    throw new ApiError(400, 'Maximum 200 records allowed per bulk batch.');
  }

  // Idempotency key support for safe retries without duplicating job execution
  const idempotencyKey = body.idempotencyKey
    ? String(body.idempotencyKey).trim()
    : null;
  if (idempotencyKey) {
    const existing = await BulkJob.findOne({
      requestedBy: adminUser._id,
      idempotencyKey,
    });
    if (existing) {
      return { job: existing, asyncQueued: false, idempotentReplay: true };
    }
  }

  const job = await BulkJob.create({
    jobCode: await generateJobCode(),
    operationType,
    requestedBy: adminUser._id,
    requestedByName: adminUser.name,
    idempotencyKey,
    status: 'queued',
    totalRecords: uniqueIds.length,
    payloadSnapshot: {
      ids: uniqueIds,
      title: body.title,
      message: body.message,
      dedupKey: body.dedupKey || idempotencyKey || undefined,
      sendEmail: Boolean(body.sendEmail),
      certificateTitle: body.certificateTitle,
      shiftName: body.shiftName,
      shiftDate: body.shiftDate,
      shiftTime: body.shiftTime,
      note: body.note,
    },
  });

  const runAsync = Boolean(body.async) || uniqueIds.length > BACKGROUND_THRESHOLD;
  if (runAsync) {
    setImmediate(() => {
      runBulkJobExecution(job._id, adminUser).catch(() => {});
    });
    return { job, asyncQueued: true, idempotentReplay: false };
  }

  const completedJob = await runBulkJobExecution(job._id, adminUser);
  return { job: completedJob, asyncQueued: false, idempotentReplay: false };
}

export async function retryFailedBulkJob(jobId, adminUser) {
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new ApiError(400, 'Invalid bulk job ID.');
  }
  const prev = await BulkJob.findById(jobId);
  if (!prev) throw new ApiError(404, 'Bulk job not found.');

  const failedIds = (prev.results || [])
    .filter((r) => r.status === 'failed')
    .map((r) => r.id);

  if (failedIds.length === 0) {
    throw new ApiError(400, 'This bulk job has no failed records to retry.');
  }

  const retryJob = await BulkJob.create({
    jobCode: await generateJobCode(),
    operationType: prev.operationType,
    requestedBy: adminUser._id,
    requestedByName: adminUser.name,
    retryOfJobId: prev._id,
    status: 'queued',
    totalRecords: failedIds.length,
    payloadSnapshot: {
      ...(prev.payloadSnapshot || {}),
      ids: failedIds,
    },
  });

  const completed = await runBulkJobExecution(retryJob._id, adminUser);
  return completed;
}

export async function getBulkJobById(jobId) {
  if (!mongoose.Types.ObjectId.isValid(jobId)) {
    throw new ApiError(400, 'Invalid bulk job ID.');
  }
  const job = await BulkJob.findById(jobId);
  if (!job) throw new ApiError(404, 'Bulk job not found.');
  return job;
}

export async function listBulkJobsAdmin(limit = 20) {
  return BulkJob.find()
    .sort({ createdAt: -1 })
    .limit(Math.min(50, Math.max(1, Number(limit) || 20)));
}

export async function exportSelectedParticipantsCsv(ids = [], adminUser) {
  const uniqueIds = Array.from(
    new Set((Array.isArray(ids) ? ids : []).map((s) => String(s || '').trim()).filter(Boolean))
  );
  if (uniqueIds.length === 0) {
    throw new ApiError(400, 'Select at least one registration ID to export.');
  }

  const objectIds = uniqueIds.filter((id) => mongoose.Types.ObjectId.isValid(id));
  const regs = await Registration.find({
    $or: [{ _id: { $in: objectIds } }, { registrationCode: { $in: uniqueIds } }],
  }).populate('eventId', 'title date venue category');

  const headers = [
    'Registration Code',
    'Event Title',
    'Type',
    'Team Name',
    'Status',
    'Role',
    'Participant Name',
    'Email',
    'Phone',
    'USN',
    'Department',
    'Academic Year',
    'Registered At',
  ];

  const rows = [];
  for (const r of regs) {
    const people =
      r.registrationType === 'team'
        ? [
            ...(r.teamLeader ? [{ ...r.teamLeader.toObject?.() || r.teamLeader, roleLabel: 'Team Leader' }] : []),
            ...(r.members || []).map((m) => ({
              ...(m.toObject?.() || m),
              roleLabel: 'Team Member',
            })),
          ]
        : r.participant
          ? [{ ...(r.participant.toObject?.() || r.participant), roleLabel: 'Individual' }]
          : [];

    for (const p of people) {
      rows.push([
        r.registrationCode,
        r.eventId?.title || '',
        r.registrationType,
        r.teamName || '',
        r.status,
        p.roleLabel,
        p.name || '',
        p.email || '',
        p.phone || '',
        p.usn || '',
        p.department || '',
        p.academicYear || '',
        r.registeredAt ? new Date(r.registeredAt).toISOString() : '',
      ]);
    }
  }

  await recordAuditLog({
    actor: adminUser,
    actionType: 'BULK_OPERATION_COMPLETED',
    targetType: 'bulk_job',
    targetId: 'export_participants',
    outcome: 'success',
    reason: `Exported selected participants (${regs.length} registrations, ${rows.length} participant rows)`,
  });

  return [headers, ...rows]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');
}
