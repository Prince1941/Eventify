import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

// Isolated test DB for parallel-safe test runs
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_passes';
process.env.JWT_SECRET = 'eventify_passes_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const { EventPass } = await import('../src/models/EventPass.js');

let server;
let baseUrl;
let studentToken;
let student2Token;
let adminToken;
let eventA;
let eventB;

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json();
  return { status: response.status, json };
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
      name: 'Neha Verma',
      email: 'neha.passes@eventify.com',
      password: 'Password@123',
      usn: '1TD24CS150',
      phone: '9876541230',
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

  const createA = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Hackathon Alpha',
      description: 'Team coding event for pass testing.',
      category: 'Technical',
      date: '2027-10-10',
      time: '09:00 AM',
      venue: 'Auditorium A',
      organizer: 'Tech Club',
      capacity: 50,
      registrationType: 'team',
      minTeamSize: 2,
      maxTeamSize: 4,
      requireTeamName: true,
      registrationDeadline: '2027-10-09',
    },
  });
  eventA = createA.json.data;

  const createB = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Design Workshop Beta',
      description: 'UI/UX hands-on workshop.',
      category: 'Workshop',
      date: '2027-10-12',
      time: '02:00 PM',
      venue: 'Lab B',
      organizer: 'Design Guild',
      capacity: 40,
      registrationType: 'individual',
      registrationDeadline: '2027-10-11',
    },
  });
  eventB = createB.json.data;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Pending/rejected/cancelled registrations never expose active QR passes; approval issues hashed token', async () => {
  const regRes = await apiRequest(`/registrations/event/${eventB.id}`, {
    method: 'POST',
    token: student2Token,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Neha Verma',
        email: 'neha.passes@eventify.com',
        phone: '9876541230',
        usn: '1TD24CS150',
        department: 'Computer Science and Engineering',
        academicYear: '3rd Year',
        college: 'Eventify Tech',
      },
    },
  });
  assert.equal(regRes.status, 201);
  const regId = regRes.json.data.id;

  // Pending registration must not have an accessible pass
  const pendingPass = await apiRequest(`/passes/registration/${regId}`, {
    token: student2Token,
  });
  assert.equal(pendingPass.status, 400);

  const beforePasses = await apiRequest('/passes/my', { token: student2Token });
  assert.equal(beforePasses.status, 200);
  assert.equal(beforePasses.json.data.length, 0);

  // Admin approves registration -> digital pass is automatically issued
  const approveRes = await apiRequest(`/registrations/${regId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.json.data.passSummary.status, 'active');

  const afterPasses = await apiRequest('/passes/my', { token: student2Token });
  assert.equal(afterPasses.status, 200);
  assert.equal(afterPasses.json.data.length, 1);

  const pass = afterPasses.json.data[0];
  assert.ok(pass.qrToken && pass.qrToken.length >= 32);
  assert.equal(pass.registrationId, regId);
  assert.equal(pass.event.title, 'Design Workshop Beta');

  // QR token must NOT contain PII
  assert.equal(pass.qrToken.includes('Neha'), false);
  assert.equal(pass.qrToken.includes('neha.passes@eventify.com'), false);
  assert.equal(pass.qrToken.includes('9876541230'), false);

  // MongoDB stores SHA-256 hash and not the raw token
  const dbPass = await EventPass.findById(pass.id);
  assert.equal(dbPass.tokenHash.length, 64);
  assert.notEqual(dbPass.tokenHash, pass.qrToken);

  // Cross-student access is forbidden
  const otherStudentRead = await apiRequest(`/passes/registration/${regId}`, {
    token: studentToken,
  });
  assert.equal(otherStudentRead.status, 403);
});

test('Security checks: invalid QR token, cross-event mismatch, revocation, and reissue rotation', async () => {
  const passesRes = await apiRequest('/passes/my', { token: student2Token });
  const originalPass = passesRes.json.data[0];
  const originalToken = originalPass.qrToken;

  // Student cannot verify passes
  const studentVerify = await apiRequest('/passes/verify', {
    method: 'POST',
    token: student2Token,
    body: { qrToken: originalToken, eventId: eventB.id },
  });
  assert.equal(studentVerify.status, 403);

  // Invalid / forged QR token rejected
  const invalidCheck = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: 'FORGED_RANDOM_TOKEN_VALUE_12345', eventId: eventB.id },
  });
  assert.equal(invalidCheck.status, 404);

  // Mismatched event rejected (Event B pass tried at Event A)
  const mismatchCheck = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: originalToken, eventId: eventA.id },
  });
  assert.equal(mismatchCheck.status, 403);
  assert.match(mismatchCheck.json.message, /Event mismatch/i);

  // Admin revokes pass -> verification rejected immediately
  const revokeRes = await apiRequest(
    `/passes/registration/${originalPass.registrationId}/revoke`,
    {
      method: 'POST',
      token: adminToken,
      body: { reason: 'Suspicious duplicate printout' },
    }
  );
  assert.equal(revokeRes.status, 200);
  assert.equal(revokeRes.json.data.status, 'revoked');

  const revokedVerify = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: originalToken, eventId: eventB.id },
  });
  assert.equal(revokedVerify.status, 403);
  assert.match(revokedVerify.json.message, /revoked/i);

  // Student fetch should omit raw QR token on revoked pass
  const revokedList = await apiRequest('/passes/my', { token: student2Token });
  assert.equal(revokedList.json.data[0].status, 'revoked');
  assert.equal(revokedList.json.data[0].qrToken, null);

  // Admin reissues pass -> old token still fails, new token succeeds
  const reissueRes = await apiRequest(
    `/passes/registration/${originalPass.registrationId}/reissue`,
    { method: 'POST', token: adminToken }
  );
  assert.equal(reissueRes.status, 200);
  assert.equal(reissueRes.json.data.status, 'active');

  const oldAfterReissue = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: originalToken, eventId: eventB.id },
  });
  assert.equal(oldAfterReissue.status, 404);

  const refreshedPasses = await apiRequest('/passes/my', {
    token: student2Token,
  });
  const freshToken = refreshedPasses.json.data[0].qrToken;
  assert.notEqual(freshToken, originalToken);

  const validVerify = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: freshToken, eventId: eventB.id },
  });
  assert.equal(validVerify.status, 200);
  assert.equal(validVerify.json.data.pass.status, 'used');

  // Re-using an already used pass is blocked
  const reuseVerify = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: freshToken, eventId: eventB.id },
  });
  assert.equal(reuseVerify.status, 409);
});

test('Team registration QR pass supports individual member check-in and automatic revocation on cancel', async () => {
  const teamRegRes = await apiRequest(`/registrations/event/${eventA.id}`, {
    method: 'POST',
    token: student2Token,
    body: {
      registrationType: 'team',
      teamName: 'Pass Pioneers',
      teamLeader: {
        name: 'Neha Verma',
        email: 'neha.passes@eventify.com',
        phone: '9876541230',
        usn: '1TD24CS150',
        department: 'Computer Science and Engineering',
        academicYear: '3rd Year',
        college: 'Eventify Tech',
      },
      members: [
        {
          name: 'Kabir Mehta',
          email: 'kabir.team@eventify.com',
          phone: '9876541299',
          usn: '1TD24CS151',
          department: 'Information Science and Engineering',
          academicYear: '3rd Year',
          college: 'Eventify Tech',
        },
      ],
    },
  });
  assert.equal(teamRegRes.status, 201);
  const teamRegId = teamRegRes.json.data.id;

  await apiRequest(`/registrations/${teamRegId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });

  const myPasses = await apiRequest('/passes/my', { token: student2Token });
  const teamPass = myPasses.json.data.find(
    (p) => p.registrationId === teamRegId
  );
  assert.ok(teamPass);
  assert.equal(teamPass.participants.length, 2);

  // Check in Team Leader only -> pass stays active (1/2)
  const checkMember1 = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: {
      qrToken: teamPass.qrToken,
      eventId: eventA.id,
      memberEmail: 'neha.passes@eventify.com',
    },
  });
  assert.equal(checkMember1.status, 200);
  assert.equal(checkMember1.json.data.pass.status, 'active');
  assert.equal(checkMember1.json.data.pass.checkedInCount, 1);

  // Duplicate check-in of same team member rejected
  const dupMember1 = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: {
      qrToken: teamPass.qrToken,
      eventId: eventA.id,
      memberEmail: 'neha.passes@eventify.com',
    },
  });
  assert.equal(dupMember1.status, 409);

  // Check in Member 2 -> pass transitions to 'used' (2/2)
  const checkMember2 = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: {
      qrToken: teamPass.qrToken,
      eventId: eventA.id,
      memberEmail: 'kabir.team@eventify.com',
    },
  });
  assert.equal(checkMember2.status, 200);
  assert.equal(checkMember2.json.data.pass.status, 'used');
  assert.equal(checkMember2.json.data.pass.checkedInCount, 2);

  // Cancelling registration revokes any pass automatically and omits it from active passes
  await apiRequest(`/registrations/${teamRegId}/cancel`, {
    method: 'PATCH',
    token: student2Token,
  });

  const dbCancelledPass = await EventPass.findById(teamPass.id);
  assert.equal(dbCancelledPass.status, 'revoked');

  const passesAfterCancel = await apiRequest('/passes/my', {
    token: student2Token,
  });
  assert.equal(
    passesAfterCancel.json.data.some((p) => p.registrationId === teamRegId),
    false
  );
});
