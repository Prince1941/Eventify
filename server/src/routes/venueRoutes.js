import { Router } from 'express';
import {
  addVenue,
  editVenue,
  fetchVenueBookings,
  fetchVenueCalendar,
  fetchVenues,
  moderateVenueBooking,
  submitVenueBooking,
} from '../controllers/venueController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect);
router.get('/', fetchVenues);
router.post('/', authorizeRoles('admin'), addVenue);
router.put('/:id', authorizeRoles('admin'), editVenue);
router.get('/calendar', authorizeRoles('admin', 'organizer'), fetchVenueCalendar);
router.get('/bookings', authorizeRoles('admin', 'organizer'), fetchVenueBookings);
router.post('/bookings', authorizeRoles('admin', 'organizer'), submitVenueBooking);
router.patch('/bookings/:bookingId/review', authorizeRoles('admin'), moderateVenueBooking);

export default router;
