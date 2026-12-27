import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  bulkIssueEventCertificates,
  getAuthorizedCertificatePdf,
  getEventCertificateOverview,
  issueCertificate,
  listEventCertificates,
  listStudentCertificates,
  reissueCertificate,
  revokeCertificate,
  verifyCertificatePublic,
} from '../services/certificateService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const getMyCertificates = asyncHandler(async (req, res) => {
  const certificates = await listStudentCertificates(req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Certificates fetched.',
    data: certificates,
  });
});

export const getEventCertificates = asyncHandler(async (req, res) => {
  const certificates = await listEventCertificates(req.params.eventId);
  return sendSuccess(res, {
    status: 200,
    message: 'Event certificates fetched.',
    data: certificates,
  });
});

export const getEventOverview = asyncHandler(async (req, res) => {
  const overview = await getEventCertificateOverview(req.params.eventId);
  return sendSuccess(res, {
    status: 200,
    message: 'Event certificate eligibility overview loaded.',
    data: overview,
  });
});

export const createCertificate = asyncHandler(async (req, res) => {
  const result = await issueCertificate(req.params.eventId, req.body, req.user);
  return sendSuccess(res, {
    status: 201,
    message: 'Certificate(s) issued successfully.',
    data: result,
  });
});

export const bulkCreateCertificates = asyncHandler(async (req, res) => {
  const result = await bulkIssueEventCertificates(
    req.params.eventId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 201,
    message: `Bulk generation finished: ${result.issuedCount} certificate(s) issued.`,
    data: result,
  });
});

export const revokeOneCertificate = asyncHandler(async (req, res) => {
  const cert = await revokeCertificate(
    req.params.certificateId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: `Certificate ${cert.certificateCode} revoked.`,
    data: cert,
  });
});

export const reissueOneCertificate = asyncHandler(async (req, res) => {
  const cert = await reissueCertificate(
    req.params.certificateId,
    req.body,
    req.user
  );
  return sendSuccess(res, {
    status: 200,
    message: `Certificate reissued with ID ${cert.certificateCode}.`,
    data: cert,
  });
});

export const downloadCertificatePdf = asyncHandler(async (req, res) => {
  const { filename, pdfBuffer } = await getAuthorizedCertificatePdf(
    req.params.certificateId,
    req.user
  );

  const inline = req.query.preview === '1' || req.query.inline === 'true';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${filename}"`
  );
  return res.status(200).send(pdfBuffer);
});

export const verifyCertificate = asyncHandler(async (req, res) => {
  const result = await verifyCertificatePublic(req.params.certificateCode);
  return sendSuccess(res, {
    status: 200,
    message: result.valid
      ? 'Certificate is valid and verified.'
      : 'Certificate is revoked.',
    data: result,
  });
});
