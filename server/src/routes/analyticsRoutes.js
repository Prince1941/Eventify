import { Router } from 'express';
import { fetchAdminAnalytics } from '../controllers/analyticsController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.get('/admin', protect, authorizeRoles('admin'), fetchAdminAnalytics);

export default router;
