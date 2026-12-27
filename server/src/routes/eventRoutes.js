import { Router } from 'express';
import {
  createNewEvent,
  getAllEvents,
  getSingleEvent,
  removeExistingEvent,
  updateExistingEvent,
} from '../controllers/eventController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.get('/', getAllEvents);
router.get('/:id', getSingleEvent);
router.post('/', protect, authorizeRoles('admin'), createNewEvent);
router.put('/:id', protect, authorizeRoles('admin'), updateExistingEvent);
router.delete('/:id', protect, authorizeRoles('admin'), removeExistingEvent);

export default router;
