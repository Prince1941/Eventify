import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_enterprise';
process.env.JWT_SECRET = 'eventify_enterprise_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';
process.env.EMAIL_ENABLED = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const { AuditLog } = await import('../src/models/AuditLog.js');
const { Certificate } = await import('../src/models/Certificate.js');
const { Notification } = await import('../src/models/Notification.js');

let server;
let baseUrl;
let adminToken;
let s1Token;
let s3Token;
let s1User;
let s2User;
let s3User;

async function apiRequest(path, { method = 'GET', token, body, asText = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (asText) {
    return {
      status: response.status,
      contentType: response.headers.get('content-type') || '',
      text: await response.text(),
    };
  }
  return { status: response.status, json: await response.json() };
}

before(async () => {
  await connectDatabase(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();
  await seedDatabaseIfEmpty();

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });

  const aLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });
  adminToken = aLogin.json.data.token;

  const r1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Neha Verma',
      email: 'neha.ent@eventify.com',
      password: 'Password123!',
      usn: '1TD24CS801',
      phone: '9876588801',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
    },
  });
  s1Token = r1.json.data.token;
  s1User = r1.json.data.user;

  const r2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Arjun Rao',
      email: 'arjun.ent@eventify.com',
      password: 'Password123!',
      usn: '1TD24EC802',
      phone: '9876588802',
      department: 'Electronics and Communication Engineering',
      year: '2nd Year',
    },
  });
  s2User = r2.json.data.user;

  const r3 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Pooja Iyer',
      email: 'pooja.ent@eventify.com',
      password: 'Password123!',
      usn: '1TD24CS803',
      phone: '9876588803',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
    },
  });
  s3Token = r3.json.data.token;
  s3User = r3.json.data.user;
});

after(async () => {
  try {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  } finally {
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
  }
});

test('Authorization, Audit Log Immutability & Sensitive Data Sanitization', async () => {
  // Students are strictly blocked (403) from all enterprise admin routes & permission updates
  for (const path of [
    '/admin/analytics/advanced',
    '/admin/reports/departments',
    '/admin/audit-logs',
    '/admin/bulk/jobs',
  ]) {
    const res = await apiRequest(path, { token: s1Token });
    assert.equal(res.status, 403);
  }
  const studentBulk = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: s1Token,
    body: { confirmBulk: true, operationType: 'approve_registrations', ids: ['x'] },
  });
  assert.equal(studentBulk.status, 403);

  // Trigger a failed login -> logged safely without storing password
  await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: s1User.email, password: 'WrongPassword!' },
  });

  // Admin promotes s3 temporarily via permission endpoint -> logged with before/after
  const permRes = await apiRequest(`/admin/users/${s3User.id}/permissions`, {
    method: 'PATCH',
    token: adminToken,
    body: { role: 'student', reason: 'Verified student role audit' },
  });
  assert.equal(permRes.status, 200);

  const logsRes = await apiRequest('/admin/audit-logs?limit=50', {
    token: adminToken,
  });
  assert.equal(logsRes.status, 200);
  const actionTypes = logsRes.json.data.logs.map((l) => l.actionType);
  assert.equal(actionTypes.includes('SECURITY_UNAUTHORIZED_ACCESS'), true);
  assert.equal(actionTypes.includes('SECURITY_LOGIN_FAILED'), true);
  assert.equal(actionTypes.includes('ADMIN_PERMISSION_CHANGED'), true);

  // Verify no passwords or JWTs are stored anywhere in audit logs
  const dumped = JSON.stringify(logsRes.json.data.logs);
  assert.equal(dumped.includes('WrongPassword!'), false);
  assert.equal(dumped.includes('Password123!'), false);
  assert.equal(dumped.includes('passwordHash'), false);

  // Audit logs cannot be modified or deleted even via Mongoose directly
  await assert.rejects(() =>
    AuditLog.updateOne({}, { $set: { outcome: 'tampered' } })
  );
  await assert.rejects(() => AuditLog.deleteMany({}));
});

test('Advanced Analytics (Team vs Individual vs Attendees) + Department Reports & CSV Export', async () => {
  // Create event supporting both individual & team registrations (date inside filter window 2027-09-01..2027-09-30)
  const evRes = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Enterprise Systems Summit',
      description: 'Annual technical symposium for engineering departments.',
      category: 'Technical',
      date: '2027-09-15',
      time: '09:30 AM',
      venue: 'Auditorium A',
      organizer: 'SEPM Council',
      capacity: 10,
      registrationType: 'both',
      minTeamSize: 2,
      maxTeamSize: 4,
      requireTeamName: true,
      registrationDeadline: '2027-09-12',
    },
  });
  assert.equal(evRes.status, 201);
  const evtId = evRes.json.data.id;

  // 1 Team registration (2 participants: s1 CSE + s2 ECE) + 1 Individual registration (1 participant: s3 CSE)
  const teamReg = await apiRequest(`/registrations/event/${evtId}`, {
    method: 'POST',
    token: s1Token,
    body: {
      registrationType: 'team',
      teamName: 'Data Architects',
      teamLeader: {
        name: s1User.name,
        email: s1User.email,
        phone: s1User.phone,
        usn: s1User.usn,
        department: s1User.department,
        academicYear: s1User.year,
        college: 'Eventify',
      },
      members: [
        {
          name: s2User.name,
          email: s2User.email,
          phone: s2User.phone,
          usn: s2User.usn,
          department: s2User.department,
          academicYear: s2User.year,
          college: 'Eventify',
        },
      ],
    },
  });
  assert.equal(teamReg.status, 201);

  const indReg = await apiRequest(`/registrations/event/${evtId}`, {
    method: 'POST',
    token: s3Token,
    body: {
      registrationType: 'individual',
      participant: {
        name: s3User.name,
        email: s3User.email,
        phone: s3User.phone,
        usn: s3User.usn,
        department: s3User.department,
        academicYear: s3User.year,
        college: 'Eventify',
      },
    },
  });
  assert.equal(indReg.status, 201);

  // Approve both via Bulk Execute!
  const bulkApprove = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: adminToken,
    body: {
      confirmBulk: true,
      operationType: 'approve_registrations',
      ids: [teamReg.json.data.id, indReg.json.data.id],
    },
  });
  assert.equal(bulkApprove.status, 200);
  assert.equal(bulkApprove.json.data.job.successCount, 2);

  // Mark attendance for s1 (team leader) and s3 (individual), leaving s2 absent -> 2 verified attendees out of 3 approved people
  await apiRequest(`/attendance/event/${evtId}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: teamReg.json.data.id,
      participantEmail: s1User.email,
      status: 'present',
      reason: 'Leader checked in',
    },
  });
  await apiRequest(`/attendance/event/${evtId}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: indReg.json.data.id,
      participantEmail: s3User.email,
      status: 'present',
      reason: 'Solo attendee checked in',
    },
  });

  // Add feedback from s1
  await apiRequest(`/feedback/event/${evtId}`, {
    method: 'POST',
    token: s1Token,
    body: { rating: 5, comment: 'Excellent technical summit!' },
  });

  // Verify Advanced Analytics scoped to event window 2027-09-01..2027-09-30
  const adv = await apiRequest(
    '/admin/analytics/advanced?startDate=2027-09-01&endDate=2027-09-30&category=Technical',
    { token: adminToken }
  );
  assert.equal(adv.status, 200);
  const sum = adv.json.data.summary;
  assert.equal(sum.totalRegistrations, 2); // 2 registration records
  assert.equal(sum.uniqueParticipants, 3); // 3 unique people (s1, s2, s3)
  assert.equal(sum.individualParticipants, 1);
  assert.equal(sum.teamParticipants, 2);
  assert.equal(sum.totalAttendees, 2);
  assert.equal(sum.attendancePercentage, 66.7);
  assert.equal(sum.averageRating, 5);

  // Verify Department Reports & Small-Sample Flag (< 3 unique participants in ECE & CSE) + CSV export
  const deptRep = await apiRequest(
    '/admin/reports/departments?startDate=2027-09-01&endDate=2027-09-30',
    { token: adminToken }
  );
  assert.equal(deptRep.status, 200);
  const cse = deptRep.json.data.departments.find(
    (d) => d.department === 'Computer Science and Engineering'
  );
  const ece = deptRep.json.data.departments.find(
    (d) => d.department === 'Electronics and Communication Engineering'
  );
  assert.equal(cse.registeredStudents, 2);
  assert.equal(cse.attendedCount, 2);
  assert.equal(ece.registeredStudents, 1);
  assert.equal(ece.attendedCount, 0);
  assert.equal(ece.smallSampleSize, true);

  const csvRes = await apiRequest('/admin/reports/departments/export', {
    token: adminToken,
    asText: true,
  });
  assert.equal(csvRes.status, 200);
  assert.match(csvRes.text, /Computer Science and Engineering/);

  // Bulk Generate Certificates across [teamReg (s1 present, s2 absent), nonExistentId] -> partial_failure + skips s2!
  const bulkCert = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: adminToken,
    body: {
      confirmBulk: true,
      operationType: 'generate_certificates',
      ids: [teamReg.json.data.id, '000000000000000000000000'],
    },
  });
  assert.equal(bulkCert.status, 200);
  assert.equal(bulkCert.json.data.job.status, 'partial_failure');
  assert.equal(bulkCert.json.data.job.successCount, 1);
  assert.equal(bulkCert.json.data.job.failureCount, 1);

  // s2 (absent) did NOT receive a certificate, only s1 did!
  assert.equal(
    await Certificate.countDocuments({ recipientEmail: s2User.email }),
    0
  );
  assert.equal(
    await Certificate.countDocuments({ recipientEmail: s1User.email }),
    1
  );

  // Bulk Notification with idempotencyKey + dedupKey -> replay does not duplicate notifications!
  const notifyRes1 = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: adminToken,
    body: {
      confirmBulk: true,
      operationType: 'notify_participants',
      ids: [indReg.json.data.id],
      idempotencyKey: 'batch-notify-01',
      dedupKey: 'summit-reminder',
      title: 'Check-In Gate Update',
      message: 'Gate B opens at 9:00 AM sharp.',
    },
  });
  assert.equal(notifyRes1.status, 200);

  const notifyReplay = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: adminToken,
    body: {
      confirmBulk: true,
      operationType: 'notify_participants',
      ids: [indReg.json.data.id],
      idempotencyKey: 'batch-notify-01',
      dedupKey: 'summit-reminder',
      title: 'Check-In Gate Update',
      message: 'Gate B opens at 9:00 AM sharp.',
    },
  });
  assert.equal(notifyReplay.json.data.idempotentReplay, true);
  const s3Notifs = await Notification.countDocuments({
    userId: s3User.id,
    title: 'Check-In Gate Update',
  });
  assert.equal(s3Notifs, 1);

  // Selected participants CSV export expands team members cleanly
  const exportSel = await apiRequest('/admin/bulk/export', {
    method: 'POST',
    token: adminToken,
    body: { ids: [teamReg.json.data.id] },
    asText: true,
  });
  assert.equal(exportSel.status, 200);
  assert.match(exportSel.text, /Neha Verma/);
  assert.match(exportSel.text, /Arjun Rao/);

  // Async background job mode (async: true -> 202 + poll completion)
  const asyncRes = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: adminToken,
    body: {
      confirmBulk: true,
      async: true,
      operationType: 'cancel_registrations',
      ids: [indReg.json.data.id], // verified attendance -> rejected inside job (409) without crashing queue
    },
  });
  assert.equal(asyncRes.status, 202);
  const jobId = asyncRes.json.data.job.id;
  await new Promise((r) => setTimeout(r, 250));
  const polled = await apiRequest(`/admin/bulk/jobs/${jobId}`, {
    token: adminToken,
  });
  assert.equal(polled.status, 200);
  assert.equal(polled.json.data.status, 'failed');
  assert.match(polled.json.data.results[0].message, /verified attendance/i);

  // TEST 1 & 2 extra QA checks: edit event -> verify analytics charts, empty filter, duplicate bulk approve skipped, reject flow, confirmation required, audit trail & academicYear filter
  const unconfirmedBulk = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: adminToken,
    body: { confirmBulk: false, operationType: 'approve_registrations', ids: [indReg.json.data.id] },
  });
  assert.equal(unconfirmedBulk.status, 400);

  // Re-running bulk approve on already-approved registrations skips idempotently
  const dupApprove = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: adminToken,
    body: { confirmBulk: true, operationType: 'approve_registrations', ids: [indReg.json.data.id] },
  });
  assert.equal(dupApprove.status, 200);
  assert.equal(dupApprove.json.data.job.skippedCount, 1);

  // Edit event -> triggers EVENT_UPDATED audit log
  await apiRequest(`/events/${evtId}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      ...evRes.json.data,
      venue: 'Main Auditorium Updated',
    },
  });

  // Verify Analytics charts + certificate stats + empty future date filter
  const advCharts = await apiRequest(
    '/admin/analytics/advanced?startDate=2027-09-01&endDate=2027-09-30',
    { token: adminToken }
  );
  assert.equal(advCharts.json.data.summary.certificatesGenerated, 1);
  assert.equal(advCharts.json.data.charts.registrationsOverTime.length >= 1, true);
  assert.equal(advCharts.json.data.charts.attendanceTrends.length >= 1, true);
  assert.equal(advCharts.json.data.charts.categoryDistribution.length, 1);

  const advEmpty = await apiRequest(
    '/admin/analytics/advanced?startDate=2030-01-01&endDate=2030-12-31',
    { token: adminToken }
  );
  assert.equal(advEmpty.json.data.summary.totalEvents, 0);
  assert.equal(advEmpty.json.data.summary.totalRegistrations, 0);

  // Verify Department Report academicYear filter (2nd Year -> ECE Arjun Rao only) & zero student PII in JSON
  const deptYear2 = await apiRequest(
    '/admin/reports/departments?startDate=2027-09-01&endDate=2027-09-30&academicYear=2nd%20Year',
    { token: adminToken }
  );
  assert.equal(deptYear2.status, 200);
  assert.equal(
    deptYear2.json.data.departments.some(
      (d) => d.department === 'Computer Science and Engineering'
    ),
    false
  );
  assert.equal(
    deptYear2.json.data.departments.some(
      (d) => d.department === 'Electronics and Communication Engineering'
    ),
    true
  );
  const deptDump = JSON.stringify(deptYear2.json.data);
  assert.equal(deptDump.includes('arjun.ent@eventify.com'), false);
  assert.equal(deptDump.includes('Arjun Rao'), false);

  // Verify Audit Logs contain full lifecycle actions + pagination works cleanly
  const allLogs = await apiRequest('/admin/audit-logs?page=1&limit=50', {
    token: adminToken,
  });
  const actList = allLogs.json.data.logs.map((l) => l.actionType);
  for (const expectedAction of [
    'EVENT_CREATED',
    'EVENT_UPDATED',
    'REGISTRATION_APPROVED',
    'ATTENDANCE_CORRECTED',
    'CERTIFICATE_GENERATED',
    'BULK_OPERATION_COMPLETED',
  ]) {
    assert.equal(
      actList.includes(expectedAction),
      true,
      `Missing expected audit action: ${expectedAction}`
    );
  }
  const pagedLogs = await apiRequest('/admin/audit-logs?page=1&limit=3', {
    token: adminToken,
  });
  assert.equal(pagedLogs.status, 200);
  assert.equal(pagedLogs.json.data.logs.length, 3);
  assert.equal(pagedLogs.json.data.totalPages >= 2, true);
});
