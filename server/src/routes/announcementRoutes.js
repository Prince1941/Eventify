import { Router } from 'express';
import {
  addAnnouncement,
  editAnnouncement,
  fetchAnnouncements,
  markAnnouncementRead,
} from '../controllers/announcementController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect);
router.get('/', fetchAnnouncements);
router.post('/', authorizeRoles('admin'), addAnnouncement);
router.put('/:id', authorizeRoles('admin'), editAnnouncement);
router.patch('/:id/read', markAnnouncementRead);

export default router;
