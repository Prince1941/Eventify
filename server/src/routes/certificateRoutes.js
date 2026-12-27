import { Router } from 'express';
import {
  bulkCreateCertificates,
  createCertificate,
  downloadCertificatePdf,
  getEventCertificates,
  getEventOverview,
  getMyCertificates,
  reissueOneCertificate,
  revokeOneCertificate,
  verifyCertificate,
} from '../controllers/certificateController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

// Public QR verification endpoint (returns minimal non-sensitive verification data)
router.get('/verify/:certificateCode', verifyCertificate);

// Student certificates
router.get('/my', protect, authorizeRoles('student'), getMyCertificates);

// Authorized PDF download
router.get('/:certificateId/pdf', protect, downloadCertificatePdf);

// Admin certificate management
router.get(
  '/event/:eventId',
  protect,
  authorizeRoles('admin'),
  getEventCertificates
);
router.get(
  '/event/:eventId/overview',
  protect,
  authorizeRoles('admin'),
  getEventOverview
);
router.post(
  '/event/:eventId',
  protect,
  authorizeRoles('admin'),
  createCertificate
);
router.post(
  '/event/:eventId/bulk',
  protect,
  authorizeRoles('admin'),
  bulkCreateCertificates
);
router.post(
  '/:certificateId/revoke',
  protect,
  authorizeRoles('admin'),
  revokeOneCertificate
);
router.post(
  '/:certificateId/reissue',
  protect,
  authorizeRoles('admin'),
  reissueOneCertificate
);

export default router;
