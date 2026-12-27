import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  createEvent,
  deleteEvent,
  getEventByIdentifier,
  listEvents,
  updateEvent,
} from '../services/eventService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getAllEvents = asyncHandler(async (req, res) => {
  const events = await listEvents(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Events fetched successfully.',
    data: events,
  });
});

export const getSingleEvent = asyncHandler(async (req, res) => {
  const event = await getEventByIdentifier(req.params.id);
  return sendSuccess(res, {
    status: 200,
    message: 'Event details loaded.',
    data: event,
  });
});

export const createNewEvent = asyncHandler(async (req, res) => {
  const event = await createEvent(req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: 'Event created successfully.',
    data: event,
  });
});

export const updateExistingEvent = asyncHandler(async (req, res) => {
  const event = await updateEvent(req.params.id, req.body, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Event updated successfully.',
    data: event,
  });
});

export const removeExistingEvent = asyncHandler(async (req, res) => {
  const force = req.query.force === 'true';
  const event = await deleteEvent(req.params.id, { force, actorUser: req.user });
  return sendSuccess(res, {
    status: 200,
    message: 'Event deleted successfully.',
    data: event,
  });
});
