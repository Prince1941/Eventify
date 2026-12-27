import { Router } from 'express';
import { migrateLocalStorage } from '../controllers/migrationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.post(
  '/local-storage',
  protect,
  authorizeRoles('admin'),
  migrateLocalStorage
);

export default router;
