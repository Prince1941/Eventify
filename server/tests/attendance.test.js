import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

// Isolated test DB for parallel-safe test runs
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_attendance';
process.env.JWT_SECRET = 'eventify_attendance_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const { User } = await import('../src/models/User.js');
const { Attendance } = await import('../src/models/Attendance.js');

let server;
let baseUrl;
let studentToken;
let student2Token;
let adminToken;
let organizerToken;
let eventManaged;
let eventUnmanaged;

async function apiRequest(path, { method = 'GET', token, body, rawText = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = rawText ? await response.text() : await response.json();
  return { status: response.status, json: data };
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

  const s1Login = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'student@eventify.com', password: 'student123' },
  });
  studentToken = s1Login.json.data.token;

  const s2Reg = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Siddharth Rao',
      email: 'sid.att@eventify.com',
      password: 'Password@123',
      usn: '1TD24CS210',
      phone: '9876542211',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
    },
  });
  student2Token = s2Reg.json.data.token;

  const aLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });
  adminToken = aLogin.json.data.token;

  const ev1 = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Robotics Showcase 2027',
      description: 'Managed robotics event for QR attendance.',
      category: 'Technical',
      date: '2027-11-10',
      time: '10:00 AM',
      venue: 'Robotics Arena',
      organizer: 'Prof. Kiran',
      capacity: 60,
      registrationType: 'both',
      minTeamSize: 2,
      maxTeamSize: 4,
      requireTeamName: true,
      registrationDeadline: '2027-11-09',
    },
  });
  eventManaged = ev1.json.data;

  const ev2 = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Other Restricted Seminar',
      description: 'Organizer should not manage this event.',
      category: 'Seminar',
      date: '2027-11-12',
      time: '03:00 PM',
      venue: 'Hall C',
      organizer: 'Dean Office',
      capacity: 50,
      registrationType: 'individual',
      registrationDeadline: '2027-11-11',
    },
  });
  eventUnmanaged = ev2.json.data;

  // Create Organizer user scoped strictly to eventManaged
  const orgHash = await bcrypt.hash('org12345', 10);
  await User.create({
    name: 'Prof. Kiran',
    email: 'kiran.org@eventify.com',
    passwordHash: orgHash,
    role: 'organizer',
    managedEventIds: [eventManaged._id || eventManaged.id],
    department: 'Robotics',
  });

  const orgLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'kiran.org@eventify.com', password: 'org12345' },
  });
  organizerToken = orgLogin.json.data.token;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Unauthorized access: students blocked from scanner & attendance endpoints; organizer scoped strictly to permitted events', async () => {
  const sDash = await apiRequest('/attendance/dashboard', { token: studentToken });
  assert.equal(sDash.status, 403);

  const sExport = await apiRequest('/attendance/export', { token: studentToken });
  assert.equal(sExport.status, 403);

  const sVerify = await apiRequest('/passes/verify', {
    method: 'POST',
    token: studentToken,
    body: { qrToken: 'abc', eventId: eventManaged.id },
  });
  assert.equal(sVerify.status, 403);

  // Organizer CAN view dashboard for permitted event (filtered automatically)
  const orgDash = await apiRequest('/attendance/dashboard', {
    token: organizerToken,
  });
  assert.equal(orgDash.status, 200);
  assert.equal(orgDash.json.data.events.length, 1);
  assert.equal(orgDash.json.data.events[0].id, eventManaged.id);

  // Organizer CANNOT access unmanaged event attendance
  const orgForbiddenEvt = await apiRequest(
    `/attendance/event/${eventUnmanaged.id}`,
    { token: organizerToken }
  );
  assert.equal(orgForbiddenEvt.status, 403);
});

test('Simultaneous duplicate scans and invalid QR pass handling remain atomic & secure', async () => {
  // Submit & approve solo registration on eventManaged
  const indReg = await apiRequest(`/registrations/event/${eventManaged.id}`, {
    method: 'POST',
    token: student2Token,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Siddharth Rao',
        email: 'sid.att@eventify.com',
        phone: '9876542211',
        usn: '1TD24CS210',
        department: 'Computer Science and Engineering',
        academicYear: '3rd Year',
        college: 'Eventify Tech',
      },
    },
  });
  const indRegId = indReg.json.data.id;

  await apiRequest(`/registrations/${indRegId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });

  const passesRes = await apiRequest('/passes/my', { token: student2Token });
  const pass = passesRes.json.data.find((p) => p.registrationId === indRegId);
  assert.ok(pass?.qrToken);

  // Invalid pass rejected
  const invalidRes = await apiRequest('/passes/verify', {
    method: 'POST',
    token: organizerToken,
    body: { qrToken: 'BAD_TOKEN_STRING', eventId: eventManaged.id },
  });
  assert.equal(invalidRes.status, 404);

  // Simultaneous concurrent scan attempts on exact same QR token
  const [scan1, scan2] = await Promise.all([
    apiRequest('/passes/verify', {
      method: 'POST',
      token: organizerToken,
      body: { qrToken: pass.qrToken, eventId: eventManaged.id },
    }),
    apiRequest('/passes/verify', {
      method: 'POST',
      token: adminToken,
      body: { qrToken: pass.qrToken, eventId: eventManaged.id },
    }),
  ]);

  const statuses = [scan1.status, scan2.status].sort();
  assert.deepEqual(statuses, [200, 409]);

  // Exactly 1 attendance document recorded in MongoDB with qr_scan audit log
  const docs = await Attendance.find({ registrationCode: indRegId });
  assert.equal(docs.length, 1);
  assert.equal(docs[0].method, 'qr_scan');
  assert.equal(docs[0].status, 'checked-in');
  assert.equal(docs[0].auditLog.length, 1);
});

test('Team check-in separates present vs absent members, manual marking requires audit reason, and CSV exports', async () => {
  // Pending registration cannot have manual attendance marked
  const pendingReg = await apiRequest(`/registrations/event/${eventUnmanaged.id}`, {
    method: 'POST',
    token: student2Token,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Siddharth Rao',
        email: 'sid.att@eventify.com',
        phone: '9876542211',
        usn: '1TD24CS210',
        department: 'Computer Science and Engineering',
        academicYear: '3rd Year',
        college: 'Eventify Tech',
      },
    },
  });
  const pendingRegId = pendingReg.json.data.id;

  const markPending = await apiRequest(
    `/attendance/event/${eventUnmanaged.id}`,
    {
      method: 'POST',
      token: adminToken,
      body: {
        registrationId: pendingRegId,
        participantEmail: 'sid.att@eventify.com',
        status: 'present',
        reason: 'Trying pending override',
      },
    }
  );
  assert.equal(markPending.status, 403);

  // Team registration on eventManaged (2 members)
  const teamReg = await apiRequest(`/registrations/event/${eventManaged.id}`, {
    method: 'POST',
    token: studentToken,
    body: {
      registrationType: 'team',
      teamName: 'Mech Titans',
      teamLeader: {
        name: 'Aarav Sharma',
        email: 'student@eventify.com',
        phone: '9876543210',
        usn: '1TD24CS001',
        department: 'Computer Science and Engineering',
        academicYear: '3rd Year',
        college: 'Eventify Tech',
      },
      members: [
        {
          name: 'Tara Iyer',
          email: 'tara.iyer@eventify.com',
          phone: '9876549999',
          usn: '1TD24ME022',
          department: 'Mechanical Engineering',
          academicYear: '2nd Year',
          college: 'Eventify Tech',
        },
      ],
    },
  });
  const teamRegId = teamReg.json.data.id;

  await apiRequest(`/registrations/${teamRegId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });

  const s1Passes = await apiRequest('/passes/my', { token: studentToken });
  const teamPass = s1Passes.json.data.find(
    (p) => p.registrationId === teamRegId
  );
  assert.ok(teamPass?.qrToken);

  // Scanning team QR token without memberEmail must NOT mark entire team present
  const teamInspectScan = await apiRequest('/passes/verify', {
    method: 'POST',
    token: organizerToken,
    body: { qrToken: teamPass.qrToken, eventId: eventManaged.id },
  });
  assert.equal(teamInspectScan.status, 200);
  assert.equal(teamInspectScan.json.data.requiresMemberSelection, true);
  assert.equal(teamInspectScan.json.data.presentMembers.length, 0);
  assert.equal(teamInspectScan.json.data.absentMembers.length, 2);

  // Check in ONLY Team Leader (Aarav)
  const checkLeader = await apiRequest('/passes/verify', {
    method: 'POST',
    token: organizerToken,
    body: {
      qrToken: teamPass.qrToken,
      eventId: eventManaged.id,
      memberEmail: 'student@eventify.com',
    },
  });
  assert.equal(checkLeader.status, 200);
  assert.equal(checkLeader.json.data.presentMembers.length, 1);
  assert.equal(checkLeader.json.data.absentMembers.length, 1);
  assert.equal(checkLeader.json.data.absentMembers[0].email, 'tara.iyer@eventify.com');

  // Duplicate scan for Aarav is blocked
  const dupLeader = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: {
      qrToken: teamPass.qrToken,
      eventId: eventManaged.id,
      memberEmail: 'student@eventify.com',
    },
  });
  assert.equal(dupLeader.status, 409);

  // Manual attendance requires audit reason
  const missingReason = await apiRequest(
    `/attendance/event/${eventManaged.id}`,
    {
      method: 'POST',
      token: adminToken,
      body: {
        registrationId: teamRegId,
        participantEmail: 'tara.iyer@eventify.com',
        status: 'present',
      },
    }
  );
  assert.equal(missingReason.status, 400);

  // Manual mark Tara with audit reason -> dashboard reaches 100% (3/3 on eventManaged)
  const manualOk = await apiRequest(`/attendance/event/${eventManaged.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: teamRegId,
      participantEmail: 'tara.iyer@eventify.com',
      status: 'present',
      reason: 'Student ID card verified manually by desk coordinator',
    },
  });
  assert.equal(manualOk.status, 200);
  assert.equal(manualOk.json.data.method, 'manual');
  assert.equal(manualOk.json.data.auditLog.length, 1);

  const dashRes = await apiRequest(
    `/attendance/dashboard?eventId=${eventManaged.id}`,
    { token: adminToken }
  );
  assert.equal(dashRes.status, 200);
  assert.equal(dashRes.json.data.summary.totalRegisteredParticipants, 3);
  assert.equal(dashRes.json.data.summary.presentParticipants, 3);
  assert.equal(dashRes.json.data.summary.absentParticipants, 0);
  assert.equal(dashRes.json.data.summary.attendancePercentage, 100);

  // Search by USN & export CSV
  const searchRes = await apiRequest(
    `/attendance/dashboard?eventId=${eventManaged.id}&search=1TD24ME022`,
    { token: adminToken }
  );
  assert.equal(searchRes.json.data.rows.length, 1);
  assert.equal(searchRes.json.data.rows[0].participantName, 'Tara Iyer');

  const csvRes = await apiRequest(
    `/attendance/export?eventId=${eventManaged.id}`,
    { token: adminToken, rawText: true }
  );
  assert.equal(csvRes.status, 200);
  assert.match(csvRes.json, /Mech Titans/);
  assert.match(csvRes.json, /Tara Iyer/);
  assert.match(csvRes.json, /Student ID card verified manually/);
});
