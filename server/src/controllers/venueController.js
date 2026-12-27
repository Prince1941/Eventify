import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  createVenue,
  createVenueBooking,
  getVenueAvailabilityCalendar,
  listVenueBookings,
  listVenues,
  reviewVenueBooking,
  updateVenue,
} from '../services/venueService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchVenues = asyncHandler(async (req, res) => {
  const venues = await listVenues(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Venues loaded.',
    data: venues,
  });
});

export const addVenue = asyncHandler(async (req, res) => {
  const venue = await createVenue(req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: `Venue "${venue.name}" added.`,
    data: venue,
  });
});

export const editVenue = asyncHandler(async (req, res) => {
  const venue = await updateVenue(req.params.id, req.body);
  return sendSuccess(res, {
    status: 200,
    message: `Venue "${venue.name}" updated.`,
    data: venue,
  });
});

export const fetchVenueCalendar = asyncHandler(async (req, res) => {
  const data = await getVenueAvailabilityCalendar(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Venue availability calendar loaded.',
    data,
  });
});

export const fetchVenueBookings = asyncHandler(async (req, res) => {
  const data = await listVenueBookings(req.query);
  return sendSuccess(res, {
    status: 200,
    message: 'Venue bookings loaded.',
    data,
  });
});

export const submitVenueBooking = asyncHandler(async (req, res) => {
  const booking = await createVenueBooking(req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: `Booking ${booking.bookingCode} (${booking.status}) created.`,
    data: booking,
  });
});

export const moderateVenueBooking = asyncHandler(async (req, res) => {
  const booking = await reviewVenueBooking(
    req.params.bookingId,
    req.body.status,
    req.body.note,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: `Booking ${booking.bookingCode} ${booking.status}.`,
    data: booking,
  });
});
