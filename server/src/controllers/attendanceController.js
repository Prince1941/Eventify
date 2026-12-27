import { asyncHandler } from '../middleware/errorMiddleware.js';
import {
  exportAttendanceCsv,
  getAttendanceDashboard,
  getEventAttendance,
  markAttendance,
} from '../services/attendanceService.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const fetchAttendanceDashboard = asyncHandler(async (req, res) => {
  const data = await getAttendanceDashboard(req.query, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Attendance dashboard loaded.',
    data,
  });
});

export const downloadAttendanceCsv = asyncHandler(async (req, res) => {
  const csv = await exportAttendanceCsv(req.query, req.user);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="eventify-attendance-${new Date().toISOString().slice(0, 10)}.csv"`
  );
  return res.status(200).send(csv);
});

export const fetchEventAttendance = asyncHandler(async (req, res) => {
  const data = await getEventAttendance(req.params.eventId, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Event attendance roster loaded.',
    data,
  });
});

export const recordAttendance = asyncHandler(async (req, res) => {
  const record = await markAttendance(req.params.eventId, req.body, req.user);
  return sendSuccess(res, {
    status: 200,
    message: 'Attendance recorded.',
    data: record,
  });
});
