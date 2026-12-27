import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

// Set isolated test environment BEFORE importing app/config
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test';
process.env.JWT_SECRET = 'eventify_test_jwt_secret_key_2026';
process.env.SEED_DEMO_DATA = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');

let server;
let baseUrl;

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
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
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Health check responds with ok status and standard response format', async () => {
  const { status, json } = await apiRequest('/health');
  assert.equal(status, 200);
  assert.equal(json.success, true);
  assert.equal(json.data.service, 'eventify-api');
});

test('Authentication: student signup enforces student role, login returns JWT, invalid password rejected', async () => {
  // Attempt privilege escalation via client role field
  const signup = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Riya Patel',
      email: 'riya.test@eventify.com',
      password: 'Password@123',
      role: 'admin',
      department: 'Computer Science and Engineering',
      year: '2nd Year',
      usn: '1TD24CS099',
      phone: '9876500001',
    },
  });

  assert.equal(signup.status, 201);
  assert.equal(signup.json.success, true);
  assert.equal(signup.json.data.user.role, 'student');
  assert.ok(signup.json.data.token);

  // Duplicate email fails cleanly
  const duplicate = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Riya Duplicate',
      email: 'riya.test@eventify.com',
      password: 'Password@123',
      phone: '9876500001',
    },
  });
  assert.equal(duplicate.status, 409);

  // Wrong password rejected
  const badLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: {
      email: 'riya.test@eventify.com',
      password: 'wrongpassword',
    },
  });
  assert.equal(badLogin.status, 401);
  assert.equal(badLogin.json.success, false);

  // Protected /me rejects missing token & accepts valid JWT
  const noAuth = await apiRequest('/auth/me');
  assert.equal(noAuth.status, 401);

  const meRes = await apiRequest('/auth/me', { token: signup.json.data.token });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.json.data.user.email, 'riya.test@eventify.com');
});

test('Authorization & Event CRUD: student blocked from admin endpoints, admin can manage events', async () => {
  const studentLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'student@eventify.com', password: 'student123' },
  });
  const adminLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });

  const studentToken = studentLogin.json.data.token;
  const adminToken = adminLogin.json.data.token;

  // Student blocked from creating events & reading admin registrations/analytics
  const forbiddenCreate = await apiRequest('/events', {
    method: 'POST',
    token: studentToken,
    body: {
      title: 'Unauthorized Hack',
      description: 'Students cannot create events directly.',
      category: 'Technical',
      date: '2026-08-20',
      time: '10:00 AM',
      venue: 'Auditorium',
      organizer: 'Student',
      capacity: 20,
    },
  });
  assert.equal(forbiddenCreate.status, 403);

  const forbiddenAnalytics = await apiRequest('/analytics/admin', {
    token: studentToken,
  });
  assert.equal(forbiddenAnalytics.status, 403);

  // Admin creates a team event with capacity 5
  const created = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Cloud & AI Sprint 2026',
      description: '24-hour full-stack team competition on campus.',
      category: 'Technical',
      date: '2027-09-15',
      time: '09:00 AM',
      venue: 'Innovation Center',
      organizer: 'ACM Student Chapter',
      capacity: 5,
      registrationType: 'team',
      minTeamSize: 2,
      maxTeamSize: 4,
      requireTeamName: true,
      registrationDeadline: '2027-09-14',
    },
  });

  assert.equal(created.status, 201);
  assert.equal(created.json.data.title, 'Cloud & AI Sprint 2026');
  const eventId = created.json.data.id;

  // Admin can update event
  const updated = await apiRequest(`/events/${eventId}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      ...created.json.data,
      venue: 'Main Innovation Hall',
    },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.data.venue, 'Main Innovation Hall');
});

test('Registration lifecycle: server validation, capacity math, approval, cancellation, attendance & certificates', async () => {
  const student1Login = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'student@eventify.com', password: 'student123' },
  });
  const student2Login = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'riya.test@eventify.com', password: 'Password@123' },
  });
  const adminLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });

  const s1Token = student1Login.json.data.token;
  const s2Token = student2Login.json.data.token;
  const adminToken = adminLogin.json.data.token;

  // Find Cloud & AI Sprint 2026 (capacity 5, team 2..4)
  const eventsRes = await apiRequest('/events');
  const targetEvent = eventsRes.json.data.find(
    (e) => e.title === 'Cloud & AI Sprint 2026'
  );
  assert.ok(targetEvent);

  // Reject team with duplicate member email
  const dupEmailTeam = await apiRequest(`/registrations/event/${targetEvent.id}`, {
    method: 'POST',
    token: s1Token,
    body: {
      registrationType: 'team',
      teamName: 'Bug Hunters',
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
          name: 'Clone User',
          email: 'student@eventify.com',
          phone: '9876543211',
          usn: '1TD24CS002',
          department: 'Computer Science and Engineering',
          academicYear: '3rd Year',
          college: 'Eventify Tech',
        },
      ],
    },
  });
  assert.equal(dupEmailTeam.status, 400);

  // Valid 3-participant team registration (forces initial status='pending' even if client passes 'approved')
  const validTeam = await apiRequest(`/registrations/event/${targetEvent.id}`, {
    method: 'POST',
    token: s1Token,
    body: {
      registrationType: 'team',
      teamName: 'Stack Builders',
      status: 'approved',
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
          name: 'Dev One',
          email: 'dev1@eventify.com',
          phone: '9876543212',
          usn: '1TD24CS010',
          department: 'Computer Science and Engineering',
          academicYear: '3rd Year',
          college: 'Eventify Tech',
        },
        {
          name: 'Dev Two',
          email: 'dev2@eventify.com',
          phone: '9876543213',
          usn: '1TD24CS011',
          department: 'Information Science and Engineering',
          academicYear: '3rd Year',
          college: 'Eventify Tech',
        },
      ],
    },
  });

  assert.equal(validTeam.status, 201);
  assert.equal(validTeam.json.data.status, 'pending');
  assert.equal(validTeam.json.data.participantCount, 3);
  const regCode = validTeam.json.data.id;

  // Remaining seats should now be 5 - 3 = 2; a 3-person team from Riya must fail capacity check
  const overCapacity = await apiRequest(`/registrations/event/${targetEvent.id}`, {
    method: 'POST',
    token: s2Token,
    body: {
      registrationType: 'team',
      teamName: 'Overflow Squad',
      teamLeader: {
        name: 'Riya Patel',
        email: 'riya.test@eventify.com',
        phone: '9876500001',
        usn: '1TD24CS099',
        department: 'Computer Science and Engineering',
        academicYear: '2nd Year',
        college: 'Eventify Tech',
      },
      members: [
        {
          name: 'M2',
          email: 'm2@eventify.com',
          phone: '9876500002',
          usn: '1TD24CS098',
          department: 'Computer Science and Engineering',
          academicYear: '2nd Year',
          college: 'Eventify Tech',
        },
        {
          name: 'M3',
          email: 'm3@eventify.com',
          phone: '9876500003',
          usn: '1TD24CS097',
          department: 'Computer Science and Engineering',
          academicYear: '2nd Year',
          college: 'Eventify Tech',
        },
      ],
    },
  });
  assert.equal(overCapacity.status, 400);

  // Student 2 cannot cancel Student 1's registration
  const forbiddenCancel = await apiRequest(`/registrations/${regCode}/cancel`, {
    method: 'PATCH',
    token: s2Token,
  });
  assert.equal(forbiddenCancel.status, 403);

  // Deleting an event with active registrations is blocked
  const blockedDelete = await apiRequest(`/events/${targetEvent.id}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(blockedDelete.status, 409);

  // Admin approves registration
  const approved = await apiRequest(`/registrations/${regCode}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });
  assert.equal(approved.status, 200);
  assert.equal(approved.json.data.status, 'approved');

  // Admin marks attendance with audit reason and issues certificate
  const att = await apiRequest(`/attendance/event/${targetEvent.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: regCode,
      participantEmail: 'student@eventify.com',
      status: 'present',
      reason: 'Manually verified participant ID at gate',
    },
  });
  assert.equal(att.status, 200);
  assert.equal(att.json.data.status, 'present');

  const cert = await apiRequest(`/certificates/event/${targetEvent.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: regCode,
      recipientEmail: 'student@eventify.com',
      title: 'Certificate of Excellence',
    },
  });
  assert.equal(cert.status, 201);

  const myCerts = await apiRequest('/certificates/my', { token: s1Token });
  assert.equal(myCerts.status, 200);
  assert.ok(myCerts.json.data.some((c) => c.title === 'Certificate of Excellence'));

  // Student posts a team finder request and reads notifications
  const teamPost = await apiRequest(`/team-requests/event/${targetEvent.id}`, {
    method: 'POST',
    token: s2Token,
    body: {
      requestType: 'looking_for_team',
      skills: 'React, Node.js',
      message: 'Looking for a backend developer to form a 2-person team.',
    },
  });
  assert.equal(teamPost.status, 201);

  const notifs = await apiRequest('/notifications', { token: s1Token });
  assert.equal(notifs.status, 200);
  assert.ok(notifs.json.data.notifications.length > 0);

  // Safe localStorage migration skips duplicates idempotently
  const migration = await apiRequest('/migrate/local-storage', {
    method: 'POST',
    token: adminToken,
    body: {
      events: [{ id: 'evt-101', title: 'Cloud & AI Sprint 2026', date: '2027-09-15' }],
      registrations: [{ id: regCode, eventId: 'evt-101' }],
    },
  });
  assert.equal(migration.status, 200);
  assert.equal(migration.json.data.skippedEvents, 1);
  assert.equal(migration.json.data.skippedRegistrations, 1);

  // Student cancels registration -> frees capacity back to 0 occupied
  const cancelled = await apiRequest(`/registrations/${regCode}/cancel`, {
    method: 'PATCH',
    token: s1Token,
  });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.json.data.status, 'cancelled');

  const refreshedEvt = await apiRequest(`/events/${targetEvent.id}`);
  assert.equal(refreshedEvt.json.data.registeredCount, 0);
});
