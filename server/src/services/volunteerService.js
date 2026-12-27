import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ApiError } from '../middleware/errorMiddleware.js';
import { Certificate } from '../models/Certificate.js';
import { User } from '../models/User.js';
import { VolunteerApplication } from '../models/VolunteerApplication.js';
import { VolunteerOpportunity } from '../models/VolunteerOpportunity.js';
import { findEventByIdOrLegacy } from './eventService.js';
import { recordAuditLog } from './auditLogService.js';
import { recordVolunteerEngagement } from './gamificationService.js';
import { createAndDispatchNotification } from './notificationService.js';
import { assertCanManageEventAttendance } from './passService.js';

function normalizeList(input) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(',')
      : [];
  return arr.map((s) => String(s || '').trim()).filter(Boolean);
}

async function generateAppCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 8; i += 1) {
    const code = `VOL-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await VolunteerApplication.exists({ applicationCode: code });
    if (!exists) return code;
  }
  return `VOL-${year}-${Date.now().toString().slice(-6)}`;
}

async function generateVolunteerCertCode() {
  const year = new Date().getFullYear();
  for (let i = 0; i < 10; i += 1) {
    const code = `VCERT-${year}-${crypto.randomInt(1000, 9999)}`;
    const exists = await Certificate.exists({ certificateCode: code });
    if (!exists) return code;
  }
  return `VCERT-${year}-${Date.now().toString().slice(-6)}`;
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function createVolunteerOpportunity(body, adminUser) {
  const event = await findEventByIdOrLegacy(body.eventId);
  if (!event) {
    throw new ApiError(404, 'Target event not found.');
  }

  const title = String(body.title || '').trim();
  const roleName = String(body.roleName || '').trim();
  const positionsTotal = Number(body.positionsTotal);

  if (title.length < 3) {
    throw new ApiError(400, 'Opportunity title must be at least 3 characters.');
  }
  if (!roleName) {
    throw new ApiError(400, 'Volunteer role name is required.');
  }
  if (!Number.isFinite(positionsTotal) || positionsTotal < 1) {
    throw new ApiError(400, 'Number of positions must be at least 1.');
  }

  const shifts = Array.isArray(body.shifts)
    ? body.shifts
        .filter((s) => s && s.shiftName)
        .map((s) => ({
          shiftName: String(s.shiftName).trim(),
          date: String(s.date || event.date).trim(),
          startTime: String(s.startTime || event.time || '09:00 AM').trim(),
          endTime: String(s.endTime || '01:00 PM').trim(),
          capacity: Math.max(1, Number(s.capacity) || positionsTotal),
        }))
    : [];

  const opp = await VolunteerOpportunity.create({
    eventId: event._id,
    title,
    roleName,
    description: String(body.description || '').trim(),
    responsibilities: normalizeList(body.responsibilities),
    requiredSkills: normalizeList(body.requiredSkills),
    positionsTotal,
    shifts,
    applicationDeadline: String(
      body.applicationDeadline || event.registrationDeadline || event.date || ''
    ).trim(),
    status: ['open', 'closed', 'cancelled'].includes(body.status)
      ? body.status
      : 'open',
    createdBy: adminUser._id,
  });

  await opp.populate('eventId', 'title date time venue category status');
  return opp;
}

export async function updateVolunteerOpportunity(oppId, body) {
  if (!mongoose.Types.ObjectId.isValid(oppId)) {
    throw new ApiError(400, 'Invalid opportunity ID.');
  }
  const opp = await VolunteerOpportunity.findById(oppId);
  if (!opp) throw new ApiError(404, 'Volunteer opportunity not found.');

  if (body.title !== undefined) opp.title = String(body.title).trim();
  if (body.roleName !== undefined) opp.roleName = String(body.roleName).trim();
  if (body.description !== undefined) {
    opp.description = String(body.description).trim();
  }
  if (body.responsibilities !== undefined) {
    opp.responsibilities = normalizeList(body.responsibilities);
  }
  if (body.requiredSkills !== undefined) {
    opp.requiredSkills = normalizeList(body.requiredSkills);
  }
  if (body.positionsTotal !== undefined) {
    const pos = Number(body.positionsTotal);
    if (!Number.isFinite(pos) || pos < 1) {
      throw new ApiError(400, 'Positions must be at least 1.');
    }
    opp.positionsTotal = pos;
  }
  if (body.applicationDeadline !== undefined) {
    opp.applicationDeadline = String(body.applicationDeadline).trim();
  }
  if (
    body.status !== undefined &&
    ['open', 'closed', 'cancelled'].includes(body.status)
  ) {
    opp.status = body.status;
  }
  if (Array.isArray(body.shifts)) {
    opp.shifts = body.shifts
      .filter((s) => s && s.shiftName)
      .map((s) => ({
        shiftName: String(s.shiftName).trim(),
        date: String(s.date || '').trim(),
        startTime: String(s.startTime || '09:00 AM').trim(),
        endTime: String(s.endTime || '01:00 PM').trim(),
        capacity: Math.max(1, Number(s.capacity) || opp.positionsTotal),
      }));
  }

  await opp.save();
  await opp.populate('eventId', 'title date time venue category status');
  return opp;
}

export async function listVolunteerOpportunities(filters = {}, user = null) {
  const query = {};
  if (filters.status && filters.status !== 'All') {
    query.status = filters.status;
  } else if (user?.role === 'student') {
    query.status = 'open';
  }
  if (filters.eventId && filters.eventId !== 'All') {
    const evt = await findEventByIdOrLegacy(filters.eventId);
    if (evt) query.eventId = evt._id;
  }

  const [opportunities, activeApps, myApps] = await Promise.all([
    VolunteerOpportunity.find(query)
      .populate('eventId', 'title date time venue category status')
      .sort({ createdAt: -1 }),
    VolunteerApplication.find({
      status: { $in: ['approved', 'assigned', 'accepted', 'completed'] },
    }).select('opportunityId'),
    user
      ? VolunteerApplication.find({ userId: user._id }).select(
          'opportunityId status applicationCode'
        )
      : Promise.resolve([]),
  ]);

  const filledMap = new Map();
  for (const app of activeApps) {
    const k = app.opportunityId.toString();
    filledMap.set(k, (filledMap.get(k) || 0) + 1);
  }
  const myAppMap = new Map(
    myApps.map((a) => [a.opportunityId.toString(), a])
  );

  return opportunities.map((opp) => {
    const id = opp._id.toString();
    const filledPositions = filledMap.get(id) || 0;
    const myApp = myAppMap.get(id);
    return {
      ...opp.toJSON(),
      filledPositions,
      remainingPositions: Math.max(0, opp.positionsTotal - filledPositions),
      myApplication: myApp
        ? {
            id: myApp._id.toString(),
            applicationCode: myApp.applicationCode,
            status: myApp.status,
          }
        : null,
    };
  });
}

export async function applyForVolunteerRole(oppId, studentUser, body = {}) {
  if (!studentUser || studentUser.role !== 'student') {
    throw new ApiError(403, 'Only students can apply for volunteer roles.');
  }
  if (!mongoose.Types.ObjectId.isValid(oppId)) {
    throw new ApiError(400, 'Invalid volunteer opportunity ID.');
  }

  const opp = await VolunteerOpportunity.findById(oppId).populate('eventId');
  if (!opp) throw new ApiError(404, 'Volunteer opportunity not found.');
  if (opp.status !== 'open') {
    throw new ApiError(400, 'Applications are closed for this volunteer role.');
  }

  const today = new Date().toISOString().slice(0, 10);
  if (opp.applicationDeadline && today > opp.applicationDeadline) {
    throw new ApiError(
      400,
      `Application deadline (${opp.applicationDeadline}) has passed.`
    );
  }

  const existing = await VolunteerApplication.exists({
    opportunityId: opp._id,
    userId: studentUser._id,
  });
  if (existing) {
    throw new ApiError(
      409,
      'You have already applied for this volunteer opportunity.'
    );
  }

  try {
    const app = await VolunteerApplication.create({
      applicationCode: await generateAppCode(),
      opportunityId: opp._id,
      eventId: opp.eventId._id,
      userId: studentUser._id,
      applicantName: studentUser.name,
      applicantEmail: studentUser.email,
      department: studentUser.department || '',
      academicYear: studentUser.year || '',
      usn: studentUser.usn || '',
      skills: normalizeList(
        body.skills !== undefined ? body.skills : studentUser.skills || []
      ),
      experience: String(body.experience || '').trim(),
      preferredShift: String(body.preferredShift || '').trim(),
      status: 'pending',
      auditLog: [
        {
          action: 'applied',
          actorId: studentUser._id,
          actorName: studentUser.name,
          note: `Applied for ${opp.roleName}`,
        },
      ],
    });

    await app.populate('opportunityId');
    await app.populate('eventId', 'title date time venue');
    return app;
  } catch (err) {
    if (err?.code === 11000) {
      throw new ApiError(
        409,
        'You have already applied for this volunteer opportunity.'
      );
    }
    throw err;
  }
}

export async function listMyVolunteerApplications(studentUser) {
  return VolunteerApplication.find({ userId: studentUser._id })
    .populate('opportunityId')
    .populate('eventId', 'title date time venue category')
    .populate('certificateId', 'certificateCode status')
    .sort({ createdAt: -1 });
}

export async function listVolunteerApplicationsAdmin(filters = {}, actorUser) {
  const query = {};
  if (filters.eventId && filters.eventId !== 'All') {
    const evt = await findEventByIdOrLegacy(filters.eventId);
    if (!evt) throw new ApiError(404, 'Event not found.');
    if (actorUser.role === 'organizer') {
      assertCanManageEventAttendance(actorUser, evt);
    }
    query.eventId = evt._id;
  } else if (actorUser.role === 'organizer') {
    query.eventId = { $in: actorUser.managedEventIds || [] };
  }

  if (filters.opportunityId && filters.opportunityId !== 'All') {
    query.opportunityId = filters.opportunityId;
  }
  if (filters.status && filters.status !== 'All') {
    query.status = filters.status;
  }

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 25));
  const skip = (page - 1) * limit;

  const [applications, totalCount] = await Promise.all([
    VolunteerApplication.find(query)
      .populate('opportunityId', 'title roleName shifts positionsTotal')
      .populate('eventId', 'title date time venue organizer')
      .populate('certificateId', 'certificateCode status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    VolunteerApplication.countDocuments(query),
  ]);

  return {
    applications,
    totalCount,
    page,
    totalPages: Math.max(1, Math.ceil(totalCount / limit)),
  };
}

export async function reviewVolunteerApplication(appId, body, adminUser) {
  if (!mongoose.Types.ObjectId.isValid(appId)) {
    throw new ApiError(400, 'Invalid application ID.');
  }
  const decision = String(body.status || '').trim().toLowerCase();
  if (!['approved', 'rejected'].includes(decision)) {
    throw new ApiError(400, 'Decision must be approved or rejected.');
  }

  const app = await VolunteerApplication.findById(appId)
    .populate('opportunityId')
    .populate('eventId', 'title date time venue');
  if (!app) throw new ApiError(404, 'Volunteer application not found.');

  if (app.status === 'completed') {
    throw new ApiError(
      400,
      'Completed volunteer applications cannot be changed back to approved or rejected.'
    );
  }

  if (decision === 'approved') {
    const filled = await VolunteerApplication.countDocuments({
      opportunityId: app.opportunityId._id,
      _id: { $ne: app._id },
      status: { $in: ['approved', 'assigned', 'accepted', 'completed'] },
    });
    if (filled >= app.opportunityId.positionsTotal) {
      throw new ApiError(
        400,
        `All ${app.opportunityId.positionsTotal} position(s) for "${app.opportunityId.roleName}" are already filled.`
      );
    }
  }

  app.status = decision;
  app.auditLog.push({
    action: `application_${decision}`,
    actorId: adminUser._id,
    actorName: adminUser.name,
    note: String(body.note || '').trim() || `Marked ${decision}`,
  });
  await app.save();

  await createAndDispatchNotification({
    userId: app.userId,
    type: 'volunteer',
    category: 'volunteer',
    title: `Volunteer Application ${decision === 'approved' ? 'Approved' : 'Rejected'}`,
    message: `Your application (${app.applicationCode}) for "${app.opportunityId.roleName}" at "${app.eventId.title}" was ${decision}.`,
    actionUrl: '/student/volunteers',
    actionLabel: 'View Volunteer Status',
    relatedEventId: app.eventId._id,
    isCritical: false,
    sendEmail: false,
  });

  return app;
}

export async function assignVolunteerShift(appId, body, adminUser) {
  if (!mongoose.Types.ObjectId.isValid(appId)) {
    throw new ApiError(400, 'Invalid application ID.');
  }
  const app = await VolunteerApplication.findById(appId)
    .populate('opportunityId')
    .populate('eventId', 'title date time venue');
  if (!app) throw new ApiError(404, 'Volunteer application not found.');

  if (app.status === 'rejected' || app.status === 'completed') {
    throw new ApiError(
      400,
      `Cannot assign shift to an application with status "${app.status}".`
    );
  }

  if (!['approved', 'assigned', 'accepted'].includes(app.status)) {
    const filled = await VolunteerApplication.countDocuments({
      opportunityId: app.opportunityId._id,
      _id: { $ne: app._id },
      status: { $in: ['approved', 'assigned', 'accepted', 'completed'] },
    });
    if (filled >= app.opportunityId.positionsTotal) {
      throw new ApiError(
        400,
        `All ${app.opportunityId.positionsTotal} position(s) for "${app.opportunityId.roleName}" are already filled.`
      );
    }
  }

  const shiftName = String(body.shiftName || '').trim();
  const shiftDate = String(body.shiftDate || app.eventId.date || '').trim();
  const shiftTime = String(body.shiftTime || app.eventId.time || '').trim();
  if (!shiftName) {
    throw new ApiError(400, 'Shift name is required.');
  }

  app.assignedShiftName = shiftName;
  app.assignedShiftDate = shiftDate;
  app.assignedShiftTime = shiftTime;
  app.assignmentNote = String(body.note || '').trim();
  app.status = 'assigned';
  app.auditLog.push({
    action: 'shift_assigned',
    actorId: adminUser._id,
    actorName: adminUser.name,
    note: `Assigned shift "${shiftName}" (${shiftDate} ${shiftTime})`,
  });
  await app.save();
  await recordAuditLog({
    actor: adminUser,
    actionType: 'VOLUNTEER_SHIFT_ASSIGNED',
    targetType: 'volunteer',
    targetId: app._id.toString(),
    outcome: 'success',
    after: { assignedShiftName: shiftName, assignedShiftDate: shiftDate, assignedShiftTime: shiftTime },
  });

  await createAndDispatchNotification({
    userId: app.userId,
    type: 'volunteer',
    category: 'volunteer',
    title: `Volunteer Shift Assigned: ${app.eventId.title}`,
    message: `You were assigned shift "${shiftName}" on ${shiftDate} (${shiftTime}). Please accept or decline in Volunteer Portal.`,
    actionUrl: '/student/volunteers',
    actionLabel: 'Respond to Shift',
    relatedEventId: app.eventId._id,
    isCritical: false,
    sendEmail: false,
  });

  return app;
}

export async function respondVolunteerAssignment(appId, studentUser, decision) {
  if (!mongoose.Types.ObjectId.isValid(appId)) {
    throw new ApiError(400, 'Invalid application ID.');
  }
  const normalized = String(decision || '').trim().toLowerCase();
  if (!['accept', 'accepted', 'decline', 'declined'].includes(normalized)) {
    throw new ApiError(400, 'Decision must be accept or decline.');
  }

  const app = await VolunteerApplication.findById(appId)
    .populate('opportunityId')
    .populate('eventId', 'title');
  if (!app) throw new ApiError(404, 'Volunteer application not found.');

  if (app.userId.toString() !== studentUser._id.toString()) {
    throw new ApiError(403, 'You can only respond to your own assignments.');
  }
  if (app.status !== 'assigned') {
    throw new ApiError(
      400,
      `Only "assigned" shifts can be accepted or declined (current: ${app.status}).`
    );
  }

  const nextStatus = normalized.startsWith('accept') ? 'accepted' : 'declined';
  app.status = nextStatus;
  app.assignmentResponseAt = new Date();
  app.auditLog.push({
    action: `assignment_${nextStatus}`,
    actorId: studentUser._id,
    actorName: studentUser.name,
    note: `Student ${nextStatus} shift "${app.assignedShiftName}"`,
  });
  await app.save();
  await recordAuditLog({
    actor: studentUser,
    actionType: 'VOLUNTEER_ASSIGNMENT_RESPONSE',
    targetType: 'volunteer',
    targetId: app._id.toString(),
    outcome: 'success',
    reason: `Student ${nextStatus} shift "${app.assignedShiftName}"`,
    after: { status: nextStatus },
  });
  return app;
}

export async function checkInVolunteer(appId, actorUser) {
  if (!mongoose.Types.ObjectId.isValid(appId)) {
    throw new ApiError(400, 'Invalid application ID.');
  }
  const app = await VolunteerApplication.findById(appId).populate('eventId');
  if (!app) throw new ApiError(404, 'Volunteer application not found.');
  assertCanManageEventAttendance(actorUser, app.eventId);

  if (!['approved', 'assigned', 'accepted'].includes(app.status)) {
    throw new ApiError(
      400,
      `Volunteer must be approved or assigned/accepted before check-in (current: ${app.status}).`
    );
  }

  const now = new Date();
  // Atomic guard prevents duplicate check-ins
  const checked = await VolunteerApplication.findOneAndUpdate(
    { _id: app._id, checkInAt: null },
    {
      $set: { checkInAt: now },
      $push: {
        auditLog: {
          action: 'volunteer_check_in',
          actorId: actorUser._id,
          actorName: actorUser.name,
          note: `Checked in at ${now.toISOString()}`,
        },
      },
    },
    { new: true }
  )
    .populate('opportunityId')
    .populate('eventId', 'title date time venue');

  if (!checked) {
    throw new ApiError(
      409,
      'Duplicate volunteer check-in prevented: volunteer is already checked in.'
    );
  }

  return checked;
}

export async function checkOutVolunteer(appId, actorUser) {
  if (!mongoose.Types.ObjectId.isValid(appId)) {
    throw new ApiError(400, 'Invalid application ID.');
  }
  const app = await VolunteerApplication.findById(appId).populate('eventId');
  if (!app) throw new ApiError(404, 'Volunteer application not found.');
  assertCanManageEventAttendance(actorUser, app.eventId);

  if (!app.checkInAt) {
    throw new ApiError(400, 'Volunteer must check in before checking out.');
  }
  if (app.checkOutAt) {
    throw new ApiError(409, 'Volunteer has already checked out.');
  }

  const now = new Date();
  const hours = Math.max(
    0.25,
    Math.round(((now.getTime() - app.checkInAt.getTime()) / 3600_000) * 100) /
      100
  );

  app.checkOutAt = now;
  app.hoursWorked = hours;
  app.auditLog.push({
    action: 'volunteer_check_out',
    actorId: actorUser._id,
    actorName: actorUser.name,
    note: `Checked out (${hours} hr(s))`,
  });
  await app.save();

  await app.populate('opportunityId');
  return app;
}

export async function verifyVolunteerCompletion(appId, body, actorUser) {
  if (!mongoose.Types.ObjectId.isValid(appId)) {
    throw new ApiError(400, 'Invalid application ID.');
  }
  const app = await VolunteerApplication.findById(appId)
    .populate('opportunityId')
    .populate('eventId');
  if (!app) throw new ApiError(404, 'Volunteer application not found.');
  assertCanManageEventAttendance(actorUser, app.eventId);

  if (!['approved', 'assigned', 'accepted'].includes(app.status)) {
    if (app.completionVerified || app.status === 'completed') {
      throw new ApiError(
        409,
        'Volunteer duty completion has already been verified for this application.'
      );
    }
    throw new ApiError(
      400,
      `Application status "${app.status}" cannot be verified as completed.`
    );
  }
  if (!app.checkInAt) {
    throw new ApiError(
      400,
      'Volunteer attendance check-in is required before verifying completion.'
    );
  }

  const now = new Date();
  if (!app.checkOutAt) {
    app.checkOutAt = now;
  }
  if (body.hoursWorked !== undefined) {
    const manualHours = Number(body.hoursWorked);
    if (!Number.isFinite(manualHours) || manualHours < 0) {
      throw new ApiError(400, 'Hours worked must be non-negative.');
    }
    app.hoursWorked = manualHours;
  } else if (!app.hoursWorked) {
    app.hoursWorked = Math.max(
      0.5,
      Math.round(((app.checkOutAt.getTime() - app.checkInAt.getTime()) / 3600_000) * 100) / 100
    );
  }

  app.status = 'completed';
  app.completionVerified = true;
  app.verifiedBy = actorUser._id;
  app.verifiedAt = now;
  app.verificationNote = String(body.note || 'Duty verified by organizer/admin').trim();
  app.auditLog.push({
    action: 'completion_verified',
    actorId: actorUser._id,
    actorName: actorUser.name,
    note: `${app.verificationNote} (${app.hoursWorked} hrs)`,
  });

  await app.save();

  await recordAuditLog({
    actor: actorUser,
    actionType: 'VOLUNTEER_COMPLETION_VERIFIED',
    targetType: 'volunteer',
    targetId: app._id.toString(),
    outcome: 'success',
    reason: app.verificationNote,
    after: { status: 'completed', completionVerified: true, hoursWorked: app.hoursWorked },
  });

  // Award leaderboard volunteer points idempotently & evaluate badges (e.g. Super Volunteer)
  await recordVolunteerEngagement({
    userId: app.userId,
    studentEmail: app.applicantEmail,
    applicationId: app._id,
    eventId: app.eventId._id,
    roleName: app.opportunityId?.roleName || 'Event Volunteer',
    eventTitle: app.eventId.title,
  });

  await createAndDispatchNotification({
    userId: app.userId,
    type: 'volunteer',
    category: 'volunteer',
    title: `Volunteer Duty Verified: ${app.eventId.title}`,
    message: `Your service as ${app.opportunityId?.roleName || 'Volunteer'} (${app.hoursWorked} hrs) was verified and leaderboard points were credited!`,
    actionUrl: '/student/volunteers',
    actionLabel: 'View Volunteer Portal',
    relatedEventId: app.eventId._id,
    eventKey: `volunteer_verified:${app._id.toString()}`,
    isCritical: false,
    sendEmail: false,
  });

  return app;
}

export async function correctVolunteerAttendanceAdmin(appId, body, adminUser) {
  if (!mongoose.Types.ObjectId.isValid(appId)) {
    throw new ApiError(400, 'Invalid application ID.');
  }
  const reason = String(body.reason || '').trim();
  if (reason.length < 3) {
    throw new ApiError(
      400,
      'An audit reason (at least 3 characters) is required for manual corrections.'
    );
  }

  const app = await VolunteerApplication.findById(appId)
    .populate('opportunityId')
    .populate('eventId', 'title date');
  if (!app) throw new ApiError(404, 'Volunteer application not found.');

  if (body.checkInAt !== undefined) {
    if (body.checkInAt) {
      const parsedIn = new Date(body.checkInAt);
      if (Number.isNaN(parsedIn.getTime())) {
        throw new ApiError(400, 'Invalid checkInAt date.');
      }
      app.checkInAt = parsedIn;
    } else {
      app.checkInAt = null;
    }
  }
  if (body.checkOutAt !== undefined) {
    if (body.checkOutAt) {
      const parsedOut = new Date(body.checkOutAt);
      if (Number.isNaN(parsedOut.getTime())) {
        throw new ApiError(400, 'Invalid checkOutAt date.');
      }
      app.checkOutAt = parsedOut;
    } else {
      app.checkOutAt = null;
    }
  }
  if (app.checkInAt && app.checkOutAt && app.checkOutAt < app.checkInAt) {
    throw new ApiError(400, 'checkOutAt cannot be earlier than checkInAt.');
  }
  if (body.hoursWorked !== undefined) {
    const h = Number(body.hoursWorked);
    if (!Number.isFinite(h) || h < 0) {
      throw new ApiError(400, 'Invalid hoursWorked value.');
    }
    app.hoursWorked = h;
  } else if (
    (body.checkInAt !== undefined || body.checkOutAt !== undefined) &&
    app.checkInAt &&
    app.checkOutAt
  ) {
    app.hoursWorked =
      Math.round(((app.checkOutAt.getTime() - app.checkInAt.getTime()) / 3600_000) * 100) /
      100;
  }

  app.auditLog.push({
    action: 'manual_correction',
    actorId: adminUser._id,
    actorName: adminUser.name,
    note: reason,
  });
  await app.save();
  await recordAuditLog({
    actor: adminUser,
    actionType: 'VOLUNTEER_AUDIT_CORRECTION',
    targetType: 'volunteer',
    targetId: app._id.toString(),
    outcome: 'success',
    reason,
    after: { hoursWorked: app.hoursWorked, checkInAt: app.checkInAt, checkOutAt: app.checkOutAt },
  });
  return app;
}

/**
 * Integrate Volunteer Completion with existing Certificate module.
 */
export async function issueVolunteerCertificateAdmin(appId, body, adminUser) {
  if (!mongoose.Types.ObjectId.isValid(appId)) {
    throw new ApiError(400, 'Invalid volunteer application ID.');
  }
  const app = await VolunteerApplication.findById(appId)
    .populate('opportunityId')
    .populate('eventId');
  if (!app) throw new ApiError(404, 'Volunteer application not found.');

  if (!app.completionVerified || app.status !== 'completed') {
    throw new ApiError(
      403,
      'Volunteer certificate rejected: duty completion must be verified before issuing a certificate.'
    );
  }

  const existingCert = await Certificate.findOne({
    eventId: app.eventId._id,
    recipientEmail: app.applicantEmail,
    certificateCategory: 'volunteer',
  });
  if (existingCert) {
    throw new ApiError(
      409,
      'Duplicate certificate blocked: volunteer certificate already issued for this event.'
    );
  }

  const roleName = app.opportunityId?.roleName || 'Event Volunteer';
  const code = await generateVolunteerCertCode();

  const userDoc = await User.findById(app.userId).select('usn');

  const cert = await Certificate.create({
    certificateCode: code,
    eventId: app.eventId._id,
    registrationId: null,
    volunteerApplicationId: app._id,
    certificateCategory: 'volunteer',
    volunteerRole: roleName,
    userId: app.userId,
    recipientName: app.applicantName,
    recipientEmail: app.applicantEmail,
    usn: app.usn || userDoc?.usn || '',
    title: String(body.title || '').trim() || 'Certificate of Volunteer Service',
    organizerName: app.eventId.organizer || 'Eventify Organizing Committee',
    institutionName:
      String(body.institutionName || '').trim() ||
      'Eventify Institute of Technology',
    signatoryName: String(body.signatoryName || '').trim() || adminUser.name,
    signatoryTitle:
      String(body.signatoryTitle || '').trim() ||
      adminUser.title ||
      'Dean of Student Affairs & Events',
    issuedAt: new Date(),
    issuedBy: adminUser._id,
    issuedByName: adminUser.name,
    history: [
      {
        action: 'issued',
        actorId: adminUser._id,
        actorName: adminUser.name,
        reason: `Verified volunteer service (${roleName}, ${app.hoursWorked} hrs)`,
        certificateCode: code,
      },
    ],
  });

  app.certificateId = cert._id;
  app.auditLog.push({
    action: 'certificate_issued',
    actorId: adminUser._id,
    actorName: adminUser.name,
    note: `Issued volunteer certificate ${code} (${roleName})`,
  });
  await app.save();
  await recordAuditLog({
    actor: adminUser,
    actionType: 'CERTIFICATE_GENERATED',
    targetType: 'certificate',
    targetId: cert._id.toString(),
    outcome: 'success',
    after: { certificateCode: code, certificateCategory: 'volunteer', volunteerRole: roleName },
  });

  await createAndDispatchNotification({
    userId: app.userId,
    type: 'certificate',
    category: 'certificate',
    title: `Volunteer Certificate Issued: ${app.eventId.title}`,
    message: `Your Volunteer Certificate (${code}) for serving as ${roleName} at "${app.eventId.title}" is ready to download.`,
    actionUrl: '/student/certificates',
    actionLabel: 'Download Certificate PDF',
    relatedEventId: app.eventId._id,
    eventKey: `cert_issued:${cert._id.toString()}`,
    isCritical: true,
    eventDoc: app.eventId,
  });

  return cert;
}

export async function exportVolunteersCsv(filters = {}, actorUser) {
  const { applications } = await listVolunteerApplicationsAdmin(
    { ...filters, page: 1, limit: 100 },
    actorUser
  );

  const headers = [
    'Application Code',
    'Event Title',
    'Volunteer Role',
    'Applicant Name',
    'Email',
    'USN',
    'Department',
    'Year',
    'Skills',
    'Status',
    'Assigned Shift',
    'Hours Worked',
    'Completion Verified',
    'Certificate Code',
  ];

  const rows = applications.map((a) => [
    a.applicationCode,
    a.eventId?.title || '',
    a.opportunityId?.roleName || '',
    a.applicantName,
    a.applicantEmail,
    a.usn || '',
    a.department || '',
    a.academicYear || '',
    (a.skills || []).join('; '),
    a.status,
    a.assignedShiftName
      ? `${a.assignedShiftName} (${a.assignedShiftDate} ${a.assignedShiftTime})`
      : 'Unassigned',
    a.hoursWorked || 0,
    a.completionVerified ? 'Yes' : 'No',
    a.certificateId?.certificateCode || 'Not Issued',
  ]);

  return [headers, ...rows]
    .map((line) => line.map(escapeCsvCell).join(','))
    .join('\n');
}
