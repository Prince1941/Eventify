import { ApiError } from '../middleware/errorMiddleware.js';
import { TeamRequest } from '../models/TeamRequest.js';
import { findEventByIdOrLegacy } from './eventService.js';

export async function listTeamRequests(eventIdParam, requester = null) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const rows = await TeamRequest.find({
    eventId: event._id,
    status: { $ne: 'closed' },
  }).sort({ createdAt: -1 });

  const isAdmin = requester?.role === 'admin';
  const requesterId = requester?._id?.toString();

  return rows.map((row) => {
    const json = row.toJSON();
    if (!isAdmin && json.userId !== requesterId) {
      delete json.authorEmail;
    }
    return json;
  });
}

export async function createTeamRequest(eventIdParam, user, body = {}) {
  const event = await findEventByIdOrLegacy(eventIdParam);
  if (!event) {
    throw new ApiError(404, 'Event not found.');
  }

  const message = String(body.message || '').trim();
  if (message.length < 10) {
    throw new ApiError(
      400,
      'Please write a short message (at least 10 characters) describing what you are looking for.'
    );
  }

  const requestType = ['looking_for_team', 'looking_for_members'].includes(
    body.requestType
  )
    ? body.requestType
    : 'looking_for_team';

  const skills = Array.isArray(body.skills)
    ? body.skills.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
    : String(body.skills || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);

  return TeamRequest.create({
    eventId: event._id,
    userId: user._id,
    authorName: user.name,
    authorEmail: user.email,
    department: String(body.department || user.department || '').trim(),
    academicYear: String(body.academicYear || user.academicYear || '').trim(),
    requestType,
    skills,
    message,
    status: 'open',
  });
}

export async function updateTeamRequestStatus(requestId, user, nextStatus) {
  const reqDoc = await TeamRequest.findById(requestId);
  if (!reqDoc) {
    throw new ApiError(404, 'Team request not found.');
  }

  const isOwner = reqDoc.userId.toString() === user._id.toString();
  if (!isOwner && user.role !== 'admin') {
    throw new ApiError(
      403,
      'You do not have permission to update this team request.'
    );
  }

  if (!['open', 'matched', 'closed'].includes(nextStatus)) {
    throw new ApiError(400, 'Invalid team request status.');
  }

  reqDoc.status = nextStatus;
  await reqDoc.save();
  return reqDoc;
}

export async function deleteTeamRequest(requestId, user) {
  const reqDoc = await TeamRequest.findById(requestId);
  if (!reqDoc) {
    throw new ApiError(404, 'Team request not found.');
  }

  const isOwner = reqDoc.userId.toString() === user._id.toString();
  if (!isOwner && user.role !== 'admin') {
    throw new ApiError(
      403,
      'You do not have permission to delete this team request.'
    );
  }

  await reqDoc.deleteOne();
  return reqDoc;
}
