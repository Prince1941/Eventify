import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

// Isolated test DB for parallel-safe test runs
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_certificates';
process.env.JWT_SECRET = 'eventify_certificates_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');

let server;
let baseUrl;
let student1Token;
let student2Token;
let adminToken;
let testEvent;

async function apiRequest(path, { method = 'GET', token, body, asBuffer = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (asBuffer) {
    const arrayBuf = await response.arrayBuffer();
    return {
      status: response.status,
      contentType: response.headers.get('content-type') || '',
      buffer: Buffer.from(arrayBuf),
    };
  }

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
  student1Token = s1Login.json.data.token;

  const s2Reg = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Rohan Kulkarni',
      email: 'rohan.cert@eventify.com',
      password: 'Password@123',
      usn: '1TD24CS401',
      phone: '9876544401',
      department: 'Computer Science and Engineering',
      year: '4th Year',
    },
  });
  student2Token = s2Reg.json.data.token;

  const aLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });
  adminToken = aLogin.json.data.token;

  const evRes = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'National AI Symposium 2027',
      description: 'Annual symposium for certificate & eligibility verification.',
      category: 'Technical',
      date: '2027-11-20',
      time: '09:30 AM',
      venue: 'Convention Center',
      organizer: 'AI Research Society',
      capacity: 100,
      registrationType: 'both',
      minTeamSize: 2,
      maxTeamSize: 4,
      requireTeamName: true,
      registrationDeadline: '2027-11-19',
    },
  });
  testEvent = evRes.json.data;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Eligibility & team check: only approved + attended members receive certificates; manual exception logs reason', async () => {
  // 1) Unapproved pending registration cannot receive a certificate
  const pendingReg = await apiRequest(`/registrations/event/${testEvent.id}`, {
    method: 'POST',
    token: student2Token,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Rohan Kulkarni',
        email: 'rohan.cert@eventify.com',
        phone: '9876544401',
        usn: '1TD24CS401',
        department: 'Computer Science and Engineering',
        academicYear: '4th Year',
        college: 'Eventify Tech',
      },
    },
  });
  const pendingRegId = pendingReg.json.data.id;

  const pendingCertAttempt = await apiRequest(`/certificates/event/${testEvent.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: pendingRegId,
      recipientEmail: 'rohan.cert@eventify.com',
    },
  });
  assert.equal(pendingCertAttempt.status, 403);

  // 2) Team of 2 approved, ONLY Member 1 (student@eventify.com) attends
  const teamReg = await apiRequest(`/registrations/event/${testEvent.id}`, {
    method: 'POST',
    token: student1Token,
    body: {
      registrationType: 'team',
      teamName: 'Neural Sparks',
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
          name: 'Ananya Sen',
          email: 'ananya.absent@eventify.com',
          phone: '9876544499',
          usn: '1TD24CS409',
          department: 'Information Science and Engineering',
          academicYear: '3rd Year',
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

  // Before attendance is recorded, certificate issuance is blocked
  const noAttAttempt = await apiRequest(`/certificates/event/${testEvent.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: teamRegId,
      recipientEmail: 'student@eventify.com',
    },
  });
  assert.equal(noAttAttempt.status, 403);

  // Mark attendance for Aarav ONLY (Ananya did not attend)
  await apiRequest(`/attendance/event/${testEvent.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: teamRegId,
      participantEmail: 'student@eventify.com',
      status: 'present',
      reason: 'Attended morning & afternoon keynote sessions',
    },
  });

  // Bulk generate certificates -> issues 1 (Aarav) and skips 1 ineligible (Ananya)
  const bulk1 = await apiRequest(`/certificates/event/${testEvent.id}/bulk`, {
    method: 'POST',
    token: adminToken,
    body: { title: 'Certificate of Excellence' },
  });
  assert.equal(bulk1.status, 201);
  assert.equal(bulk1.json.data.issuedCount, 1);
  assert.equal(bulk1.json.data.skippedIneligibleCount, 1);
  assert.equal(bulk1.json.data.issued[0].recipientName, 'Aarav Sharma');

  // Second bulk run skips duplicate without issuing a 2nd certificate
  const bulk2 = await apiRequest(`/certificates/event/${testEvent.id}/bulk`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(bulk2.status, 201);
  assert.equal(bulk2.json.data.issuedCount, 0);
  assert.equal(bulk2.json.data.skippedDuplicatesCount, 1);

  // Duplicate single generation attempt returns 409 Conflict
  const dupSingle = await apiRequest(`/certificates/event/${testEvent.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: teamRegId,
      recipientEmail: 'student@eventify.com',
    },
  });
  assert.equal(dupSingle.status, 409);

  // Manual exception without reason rejected; with logged reason succeeds
  const badException = await apiRequest(`/certificates/event/${testEvent.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: teamRegId,
      recipientEmail: 'ananya.absent@eventify.com',
      manualException: true,
    },
  });
  assert.equal(badException.status, 400);

  const okException = await apiRequest(`/certificates/event/${testEvent.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: teamRegId,
      recipientEmail: 'ananya.absent@eventify.com',
      manualException: true,
      exceptionReason: 'Participated remotely under medical waiver approval',
    },
  });
  assert.equal(okException.status, 201);
  assert.equal(okException.json.data.manualException, true);
  assert.ok(
    okException.json.data.history.some(
      (h) => h.action === 'exception_authorized'
    )
  );
});

test('PDF download authorization, revocation, reissue, and privacy-preserving public QR verification', async () => {
  const myCerts = await apiRequest('/certificates/my', { token: student1Token });
  assert.equal(myCerts.status, 200);
  const cert = myCerts.json.data[0];
  assert.ok(cert?.certificateCode);

  // Unauthenticated PDF download rejected
  const unauthPdf = await apiRequest(`/certificates/${cert.id}/pdf`, {
    asBuffer: true,
  });
  assert.equal(unauthPdf.status, 401);

  // Another student cannot download Aarav's PDF
  const otherPdf = await apiRequest(`/certificates/${cert.id}/pdf`, {
    token: student2Token,
    asBuffer: true,
  });
  assert.equal(otherPdf.status, 403);

  // Owning student downloads authentic A4 PDF generated by backend
  const validPdf = await apiRequest(`/certificates/${cert.id}/pdf`, {
    token: student1Token,
    asBuffer: true,
  });
  assert.equal(validPdf.status, 200);
  assert.match(validPdf.contentType, /application\/pdf/);
  assert.equal(validPdf.buffer.subarray(0, 5).toString('utf8'), '%PDF-');

  // Public verification works without login and leaks zero private PII
  const publicValid = await apiRequest(
    `/certificates/verify/${encodeURIComponent(cert.certificateCode)}`
  );
  assert.equal(publicValid.status, 200);
  assert.equal(publicValid.json.data.valid, true);
  assert.equal(publicValid.json.data.recipientName, 'Aarav Sharma');
  assert.equal(publicValid.json.data.eventTitle, 'National AI Symposium 2027');
  assert.equal(publicValid.json.data.recipientEmail, undefined);
  assert.equal(publicValid.json.data.usn, undefined);

  // Admin revoke requires mandatory reason
  const badRevoke = await apiRequest(`/certificates/${cert.id}/revoke`, {
    method: 'POST',
    token: adminToken,
    body: { reason: '' },
  });
  assert.equal(badRevoke.status, 400);

  const okRevoke = await apiRequest(`/certificates/${cert.id}/revoke`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'Attendance verification audit failed' },
  });
  assert.equal(okRevoke.status, 200);
  assert.equal(okRevoke.json.data.status, 'revoked');

  // Revoked certificate PDF download is blocked
  const revokedPdf = await apiRequest(`/certificates/${cert.id}/pdf`, {
    token: student1Token,
    asBuffer: true,
  });
  assert.equal(revokedPdf.status, 403);

  // Public verification clearly flags revoked status & reason
  const publicRevoked = await apiRequest(
    `/certificates/verify/${encodeURIComponent(cert.certificateCode)}`
  );
  assert.equal(publicRevoked.status, 200);
  assert.equal(publicRevoked.json.data.valid, false);
  assert.equal(publicRevoked.json.data.status, 'revoked');
  assert.match(publicRevoked.json.data.revokedReason, /audit failed/);

  // Reissue rotates certificateCode & restores valid status
  const oldCode = cert.certificateCode;
  const reissueRes = await apiRequest(`/certificates/${cert.id}/reissue`, {
    method: 'POST',
    token: adminToken,
    body: { reason: 'Audit resolved and confirmed' },
  });
  assert.equal(reissueRes.status, 200);
  const newCode = reissueRes.json.data.certificateCode;
  assert.notEqual(newCode, oldCode);
  assert.equal(reissueRes.json.data.status, 'active');

  const oldCheck = await apiRequest(`/certificates/verify/${oldCode}`);
  assert.equal(oldCheck.status, 404);

  const newCheck = await apiRequest(`/certificates/verify/${newCode}`);
  assert.equal(newCheck.status, 200);
  assert.equal(newCheck.json.data.valid, true);
});
