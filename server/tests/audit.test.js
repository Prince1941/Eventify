import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_audit';
process.env.JWT_SECRET = 'eventify_audit_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';
process.env.EMAIL_ENABLED = 'false';
process.env.LLM_ENABLED = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const { Event } = await import('../src/models/Event.js');
const { User } = await import('../src/models/User.js');
const { Notification } = await import('../src/models/Notification.js');
const { setEmailTransporterForTesting, resetEmailTransporter } = await import(
  '../src/services/emailService.js'
);

let server;
let baseUrl;
let adminToken;
let organizerToken;
let s1Token;
let s2Token;
let s1User;
let s2User;
let teamHackathon;
let soloWorkshop;

async function apiRequest(
  path,
  { method = 'GET', token, body, headers: extraHeaders = {} } = {}
) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.arrayBuffer();

  return { status: response.status, headers: response.headers, json: data };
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

  // Create two fresh student accounts (Workflow Step 1)
  const reg1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Rahul Nair',
      email: 'rahul.audit@eventify.com',
      password: 'Password123!',
      usn: '1TD24CS901',
      phone: '9876500901',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
      interests: ['AI & ML', 'Hackathon', 'Full Stack'],
      skills: ['React', 'Node.js'],
    },
  });
  s1Token = reg1.json.data.token;
  s1User = reg1.json.data.user;

  const reg2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Priya Menon',
      email: 'priya.audit@eventify.com',
      password: 'Password123!',
      usn: '1TD24CS902',
      phone: '9876500902',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
      interests: ['AI & ML', 'Cloud'],
      skills: ['Python', 'TensorFlow'],
    },
  });
  s2Token = reg2.json.data.token;
  s2User = reg2.json.data.user;

  // Create a team-enabled Hackathon and a tight-capacity Solo Workshop
  const evTeam = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Audit Campus Hackathon 2027',
      description: 'Integrated full-lifecycle hackathon test event.',
      category: 'Technical',
      date: '2027-08-20',
      time: '09:00 AM',
      venue: 'Innovation Arena',
      organizer: 'Tech Council',
      capacity: 10,
      registrationType: 'team',
      minTeamSize: 2,
      maxTeamSize: 4,
      requireTeamName: true,
      registrationDeadline: '2027-08-18',
    },
  });
  teamHackathon = evTeam.json.data;

  const evSolo = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Single-Seat Security Clinic',
      description: 'Capacity=1 event for concurrency race protection tests.',
      category: 'Workshop',
      date: '2027-08-25',
      time: '11:00 AM',
      venue: 'Cyber Lab',
      organizer: 'InfoSec Guild',
      capacity: 1,
      registrationType: 'individual',
      registrationDeadline: '2027-08-24',
    },
  });
  soloWorkshop = evSolo.json.data;

  // Create scoped organizer for Audit Campus Hackathon
  const bcrypt = (await import('bcryptjs')).default;
  const orgHash = await bcrypt.hash('OrgPass123!', 10);
  await User.create({
    name: 'Audit Organizer',
    email: 'organizer.audit@eventify.com',
    passwordHash: orgHash,
    role: 'organizer',
    managedEventIds: [teamHackathon.id],
    department: 'Computer Science and Engineering',
  });
  const orgLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'organizer.audit@eventify.com', password: 'OrgPass123!' },
  });
  organizerToken = orgLogin.json.data.token;
});

after(async () => {
  try {
    process.env.EMAIL_ENABLED = 'false';
    resetEmailTransporter();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  } finally {
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
  }
});

test('Complete 12-step Eventify integration workflow (team match -> finalize -> approve -> pass -> notify -> scan -> cert -> recommendations)', async () => {
  // Simulate email failure tolerance during approval notifications
  process.env.EMAIL_ENABLED = 'true';
  setEmailTransporterForTesting({
    sendMail: async () => {
      throw new Error('Simulated SMTP outage');
    },
  });

  // Step 2 & 11: Browse events & load personalized AI fallback recommendations
  const browseRes = await apiRequest('/events');
  assert.equal(browseRes.status, 200);
  assert.ok(browseRes.headers.get('x-content-type-options') === 'nosniff');
  assert.ok(browseRes.headers.get('x-frame-options') === 'DENY');

  const recRes = await apiRequest('/recommendations', { token: s1Token });
  assert.equal(recRes.status, 200);
  assert.equal(recRes.json.data.engine, 'rule_based');
  assert.ok(Array.isArray(recRes.json.data.recommendations));

  // Step 12: Both students opt in to Find My Team -> suggest -> create team -> invite -> accept -> finalize
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: s1Token,
    body: {
      optedIn: true,
      skills: ['React', 'Node.js'],
      interests: ['AI & ML', 'Hackathon'],
      preferredRole: 'Full-Stack Developer',
      availability: 'Flexible',
      preferredTeamSize: 2,
    },
  });
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: s2Token,
    body: {
      optedIn: true,
      skills: ['Python', 'TensorFlow'],
      interests: ['AI & ML'],
      preferredRole: 'AI / ML Engineer',
      availability: 'Flexible',
      preferredTeamSize: 2,
    },
  });

  const suggRes = await apiRequest(
    `/team-matching/suggestions/${teamHackathon.id}`,
    { token: s1Token }
  );
  assert.equal(suggRes.status, 200);
  assert.equal(
    suggRes.json.data.suggestions.some((s) => s.userId === s2User.id),
    true
  );

  const createTeamRes = await apiRequest('/team-matching/teams', {
    method: 'POST',
    token: s1Token,
    body: {
      eventId: teamHackathon.id,
      teamName: 'Audit Titans',
      topic: 'Zero-Trust Campus Pass',
    },
  });
  assert.equal(createTeamRes.status, 201);
  const formingTeamId = createTeamRes.json.data.id;

  const inviteRes = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: s1Token,
    body: {
      teamId: formingTeamId,
      recipientUserId: s2User.id,
      message: 'Join Audit Titans!',
    },
  });
  assert.equal(inviteRes.status, 201);

  const acceptRes = await apiRequest(
    `/team-matching/invitations/${inviteRes.json.data.id}/respond`,
    {
      method: 'PATCH',
      token: s2Token,
      body: { decision: 'accept' },
    }
  );
  assert.equal(acceptRes.status, 200);

  // Step 3: Finalize forming team into official team registration
  const finalizeRes = await apiRequest(
    `/team-matching/teams/${formingTeamId}/finalize`,
    { method: 'POST', token: s1Token }
  );
  assert.equal(finalizeRes.status, 201);
  const teamRegId = finalizeRes.json.data.registration.id;

  // Step 4 & 5 & 6: Admin approves registration -> generates QR pass + in-app notification (even when SMTP throws)
  const approveRes = await apiRequest(`/registrations/${teamRegId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.json.data.passSummary.status, 'active');

  const passesRes = await apiRequest('/passes/my', { token: s1Token });
  assert.equal(passesRes.status, 200);
  const activePass = passesRes.json.data.find(
    (p) => p.registrationId === teamRegId
  );
  assert.ok(activePass?.qrToken);

  const notifAfterApprove = await apiRequest('/notifications', {
    token: s1Token,
  });
  assert.equal(notifAfterApprove.status, 200);
  assert.equal(
    notifAfterApprove.json.data.notifications.some(
      (n) => n.type === 'status' || n.type === 'pass'
    ),
    true
  );

  // Confirm email failure was gracefully recorded rather than crashing approval
  const failedEmailDoc = await Notification.findOne({
    userId: s1User.id,
    'emailDelivery.status': 'failed',
  });
  assert.ok(failedEmailDoc);
  process.env.EMAIL_ENABLED = 'false';
  resetEmailTransporter();

  // Step 7 & 8: Organizer scans ONLY Student 1's QR pass entry -> Student 1 present, Student 2 still absent
  const scanRes = await apiRequest('/passes/verify', {
    method: 'POST',
    token: organizerToken,
    body: {
      qrToken: activePass.qrToken,
      eventId: teamHackathon.id,
      memberEmail: 'rahul.audit@eventify.com',
    },
  });
  assert.equal(scanRes.status, 200);
  assert.equal(scanRes.json.data.pass.checkedInCount, 1);

  // Step 9 & 10: Bulk generate certificates -> Student 1 eligible, Student 2 absent & skipped
  const certBulkRes = await apiRequest(
    `/certificates/event/${teamHackathon.id}/bulk`,
    {
      method: 'POST',
      token: adminToken,
      body: { title: 'Certificate of Achievement' },
    }
  );
  assert.equal(certBulkRes.status, 201);
  assert.equal(certBulkRes.json.data.issuedCount, 1);
  assert.equal(certBulkRes.json.data.skippedIneligibleCount, 1);

  const issuedCert = certBulkRes.json.data.issued[0];
  assert.equal(issuedCert.recipientEmail, 'rahul.audit@eventify.com');

  // Verify student received certificate notification
  const notifAfterCert = await apiRequest('/notifications', {
    token: s1Token,
  });
  assert.equal(
    notifAfterCert.json.data.notifications.some(
      (n) => n.type === 'certificate'
    ),
    true
  );

  // Student 1 downloads PDF; Student 2 cannot download Student 1's PDF; public QR verification succeeds
  const pdfOk = await apiRequest(`/certificates/${issuedCert.id}/pdf`, {
    token: s1Token,
  });
  assert.equal(pdfOk.status, 200);
  assert.ok(pdfOk.headers.get('content-type').includes('application/pdf'));

  const pdfForbidden = await apiRequest(`/certificates/${issuedCert.id}/pdf`, {
    token: s2Token,
  });
  assert.equal(pdfForbidden.status, 403);

  const verifyPublic = await apiRequest(
    `/certificates/verify/${issuedCert.certificateCode}`
  );
  assert.equal(verifyPublic.status, 200);
  assert.equal(verifyPublic.json.data.valid, true);
  // Ensure PII email is not leaked on public verification endpoint
  assert.equal(
    JSON.stringify(verifyPublic.json.data).includes('rahul.audit@eventify.com'),
    false
  );
  process.env.EMAIL_ENABLED = 'false';
  resetEmailTransporter();
});

test('Security: expired JWT, invalid login, NoSQL operator stripping, RBAC blocks, and rate limiting', async () => {
  // Invalid login
  const badLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'rahul.audit@eventify.com', password: 'WrongPassword!' },
  });
  assert.equal(badLogin.status, 401);

  // NoSQL injection payload stripped -> never matches a user
  const nosqlAttempt = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: { $ne: null }, password: { $gt: '' } },
  });
  assert.ok([400, 401].includes(nosqlAttempt.status));

  // Expired JWT rejected with 401
  const expiredToken = jwt.sign(
    { sub: s1User.id, role: 'student' },
    process.env.JWT_SECRET,
    { expiresIn: -10 }
  );
  const expiredRes = await apiRequest('/registrations/my', {
    token: expiredToken,
  });
  assert.equal(expiredRes.status, 401);

  // Student blocked from admin actions
  const studentCreateEvt = await apiRequest('/events', {
    method: 'POST',
    token: s1Token,
    body: { title: 'Unauthorized Event' },
  });
  assert.equal(studentCreateEvt.status, 403);

  // Explicit rate limiter enforcement (auth threshold = 30 per 15 min)
  let got429 = false;
  for (let i = 0; i < 32; i += 1) {
    const attempt = await apiRequest('/auth/login', {
      method: 'POST',
      headers: { 'x-test-rate-limit': 'enforce' },
      body: { email: 'nobody@eventify.com', password: 'bad' },
    });
    if (attempt.status === 429) {
      got429 = true;
      assert.ok(attempt.headers.get('retry-after'));
      break;
    }
  }
  assert.equal(got429, true);
});

test('Concurrency & deadline enforcement: parallel registrations respect capacity=1, late team invite acceptance rejected', async () => {
  // Parallel individual registration race on capacity=1 event
  const [r1, r2] = await Promise.all([
    apiRequest(`/registrations/event/${soloWorkshop.id}`, {
      method: 'POST',
      token: s1Token,
      body: {
        registrationType: 'individual',
        participant: {
          name: 'Rahul Nair',
          email: 'rahul.audit@eventify.com',
          phone: '9876500901',
          usn: '1TD24CS901',
          department: 'Computer Science and Engineering',
          academicYear: '3rd Year',
          college: 'Eventify Tech',
        },
      },
    }),
    apiRequest(`/registrations/event/${soloWorkshop.id}`, {
      method: 'POST',
      token: s2Token,
      body: {
        registrationType: 'individual',
        participant: {
          name: 'Priya Menon',
          email: 'priya.audit@eventify.com',
          phone: '9876500902',
          usn: '1TD24CS902',
          department: 'Computer Science and Engineering',
          academicYear: '3rd Year',
          college: 'Eventify Tech',
        },
      },
    }),
  ]);

  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [201, 400]);

  const workshopDoc = await Event.findById(soloWorkshop.id);
  assert.equal(workshopDoc.registeredCount, 1);

  // Team invitation accepted AFTER event's registration deadline passes
  const createLateEvent = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Deadline Sprint Hackathon',
      description: 'Tests late invitation acceptance enforcement.',
      category: 'Technical',
      date: '2027-09-10',
      time: '10:00 AM',
      venue: 'Auditorium',
      organizer: 'Code Club',
      capacity: 20,
      registrationType: 'team',
      minTeamSize: 2,
      maxTeamSize: 3,
      requireTeamName: true,
      registrationDeadline: '2027-09-09',
    },
  });
  const lateEvent = createLateEvent.json.data;

  const team2Res = await apiRequest('/team-matching/teams', {
    method: 'POST',
    token: s1Token,
    body: { eventId: lateEvent.id, teamName: 'Late Squad' },
  });
  assert.equal(team2Res.status, 201);

  const invite2Res = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: s1Token,
    body: { teamId: team2Res.json.data.id, recipientUserId: s2User.id },
  });
  assert.equal(invite2Res.status, 201);

  // Advance/backdate deadline in DB to yesterday so deadline has expired
  await Event.findByIdAndUpdate(lateEvent.id, {
    registrationDeadline: '2020-01-01',
  });

  const lateAccept = await apiRequest(
    `/team-matching/invitations/${invite2Res.json.data.id}/respond`,
    {
      method: 'PATCH',
      token: s2Token,
      body: { decision: 'accept' },
    }
  );
  assert.equal(lateAccept.status, 400);
  assert.match(lateAccept.json.message, /deadline/i);
});
