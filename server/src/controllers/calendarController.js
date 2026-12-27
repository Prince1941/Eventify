import { ApiError, asyncHandler } from '../middleware/errorMiddleware.js';
import {
  buildIcsCalendarPayload,
  generateEventIcsFile,
  getStudentPersonalCalendar,
} from '../services/calendarService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchMyCalendar = asyncHandler(async (req, res) => {
  const data = await getStudentPersonalCalendar(req.user, req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Personal calendar loaded.',
    data,
  });
});

export const downloadMyCalendarIcs = asyncHandler(async (req, res) => {
  const { items } = await getStudentPersonalCalendar(req.user, req.query);
  const ics = buildIcsCalendarPayload(items, `${req.user.name} — Eventify Calendar`);
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="eventify-my-calendar.ics"'
  );
  return res.status(200).send(ics);
});

export const downloadEventIcs = asyncHandler(async (req, res) => {
  const result = await generateEventIcsFile(req.params.eventId);
  if (!result) {
    throw new ApiError(404, 'Event not found.');
  }
  const safeSlug = String(result.event.title || 'event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${safeSlug || 'eventify-event'}.ics"`
  );
  return res.status(200).send(result.ics);
});
