import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

// Isolated test DB for parallel-safe runs
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_notifications';
process.env.JWT_SECRET = 'eventify_notifications_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';
process.env.EMAIL_ENABLED = 'false';
process.env.APP_URL = 'http://localhost:5173';
process.env.APP_TIMEZONE = 'Asia/Kolkata';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const {
  deliverNotificationEmail,
  resetEmailTransporter,
  setEmailTransporterForTesting,
} = await import('../src/services/emailService.js');
const {
  parseEventStartUtc,
  processEventReminders,
} = await import('../src/services/reminderService.js');
const { Notification } = await import('../src/models/Notification.js');
const { User } = await import('../src/models/User.js');

let server;
let baseUrl;
let studentToken;
let memberStudentToken;
let unapprovedStudentToken;
let adminToken;
let testEvent;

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

  const sLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'student@eventify.com', password: 'student123' },
  });
  studentToken = sLogin.json.data.token;

  const mReg = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Priya Menon',
      email: 'priya.notif@eventify.com',
      password: 'Password@123',
      usn: '1TD24CS301',
      phone: '9876543301',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
    },
  });
  memberStudentToken = mReg.json.data.token;

  const uReg = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Pending User',
      email: 'pending.notif@eventify.com',
      password: 'Password@123',
      usn: '1TD24CS302',
      phone: '9876543302',
      department: 'Computer Science and Engineering',
      year: '2nd Year',
    },
  });
  unapprovedStudentToken = uReg.json.data.token;

  const aLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });
  adminToken = aLogin.json.data.token;

  const evRes = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Annual Tech Summit 2027',
      description: 'Keynote talks and engineering demos.',
      category: 'Technical',
      date: '2027-12-10',
      time: '10:00 AM',
      venue: 'Auditorium 1',
      organizer: 'Tech Society',
      capacity: 100,
      registrationType: 'both',
      minTeamSize: 2,
      maxTeamSize: 4,
      requireTeamName: true,
      registrationDeadline: '2027-12-09',
      timezone: 'Asia/Kolkata',
    },
  });
  testEvent = evRes.json.data;
});

after(async () => {
  resetEmailTransporter();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Timezone parsing accurately converts IANA local event wall time to UTC', () => {
  const istStart = parseEventStartUtc('2026-12-26', '10:00 AM', 'Asia/Kolkata');
  assert.equal(istStart.toISOString(), '2026-12-26T04:30:00.000Z');

  const utcStart = parseEventStartUtc('2026-12-26', '18:30', 'UTC');
  assert.equal(utcStart.toISOString(), '2026-12-26T18:30:00.000Z');
});

test('Email delivery tracks provider confirmation, prevents duplicate sends, and records failures without crashing', async () => {
  const studentUser = await User.findOne({ email: 'student@eventify.com' });

  // 1) When disabled/unconfigured -> status = skipped (never claims delivered)
  resetEmailTransporter();
  const notif1 = await Notification.create({
    userId: studentUser._id,
    type: 'event',
    category: 'event_update',
    title: 'Skipped Email Test',
    message: 'Testing disabled provider behavior.',
    actionUrl: `/events/${testEvent.id}`,
  });
  const skippedRes = await deliverNotificationEmail({
    notification: notif1,
    user: studentUser,
    eventDoc: testEvent,
  });
  assert.equal(skippedRes.status, 'skipped');
  assert.equal(skippedRes.delivered, false);

  // 2) Mock configured SMTP provider confirms delivery -> sent, and 2nd attempt is suppressed
  const sentEmails = [];
  setEmailTransporterForTesting({
    async sendMail(mailOptions) {
      sentEmails.push(mailOptions);
      return { messageId: `mock-msg-${sentEmails.length}` };
    },
  });

  const firstSend = await deliverNotificationEmail({
    notification: notif1,
    user: studentUser,
    eventDoc: testEvent,
  });
  assert.equal(firstSend.status, 'sent');
  assert.equal(firstSend.messageId, 'mock-msg-1');
  assert.equal(sentEmails.length, 1);
  assert.match(sentEmails[0].html, /Annual Tech Summit 2027/);
  assert.match(sentEmails[0].html, /http:\/\/localhost:5173\/events\//);

  const duplicateSend = await deliverNotificationEmail({
    notification: notif1,
    user: studentUser,
    eventDoc: testEvent,
  });
  assert.equal(duplicateSend.status, 'already_sent');
  assert.equal(sentEmails.length, 1);

  // 3) Provider failure is caught gracefully & recorded as failed
  setEmailTransporterForTesting({
    async sendMail() {
      throw new Error('SMTP connection timeout');
    },
  });
  const notifFail = await Notification.create({
    userId: studentUser._id,
    type: 'event',
    category: 'event_update',
    title: 'Failure Handling Test',
    message: 'Testing SMTP error logging.',
  });
  const failRes = await deliverNotificationEmail({
    notification: notifFail,
    user: studentUser,
  });
  assert.equal(failRes.status, 'failed');
  const updatedFailDoc = await Notification.findById(notifFail._id);
  assert.equal(updatedFailDoc.emailDelivery.status, 'failed');
  assert.match(updatedFailDoc.emailDelivery.error, /SMTP connection timeout/);

  // Restore clean delivered mock for subsequent tests
  setEmailTransporterForTesting({
    async sendMail() {
      return { messageId: `ok-${Date.now()}` };
    },
  });
});

test('Registration, approval, team member, and event detail/cancellation notifications fire end-to-end with pagination', async () => {
  // Team registration notifies leader, member, and admin
  const teamReg = await apiRequest(`/registrations/event/${testEvent.id}`, {
    method: 'POST',
    token: studentToken,
    body: {
      registrationType: 'team',
      teamName: 'Signal Builders',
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
          name: 'Priya Menon',
          email: 'priya.notif@eventify.com',
          phone: '9876543301',
          usn: '1TD24CS301',
          department: 'Computer Science and Engineering',
          academicYear: '3rd Year',
          college: 'Eventify Tech',
        },
      ],
    },
  });
  assert.equal(teamReg.status, 201);
  const teamRegId = teamReg.json.data.id;

  // Unapproved student stays pending (will NOT receive scheduled event reminders)
  await apiRequest(`/registrations/event/${testEvent.id}`, {
    method: 'POST',
    token: unapprovedStudentToken,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Pending User',
        email: 'pending.notif@eventify.com',
        phone: '9876543302',
        usn: '1TD24CS302',
        department: 'Computer Science and Engineering',
        academicYear: '2nd Year',
        college: 'Eventify Tech',
      },
    },
  });

  // Member Priya received team notification
  const memberNotifs = await apiRequest('/notifications', {
    token: memberStudentToken,
  });
  assert.ok(
    memberNotifs.json.data.notifications.some((n) =>
      n.title.includes('Signal Builders')
    )
  );

  // Admin received pending approval alert
  const adminNotifs = await apiRequest('/notifications', { token: adminToken });
  assert.ok(
    adminNotifs.json.data.notifications.some(
      (n) =>
        n.category === 'approval' &&
        n.message.includes('Signal Builders') &&
        n.actionUrl === '/admin/registrations'
    )
  );

  // Admin approves team registration -> leader receives approval + QR pass notifications
  await apiRequest(`/registrations/${teamRegId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });

  // Admin updates venue -> student receives event_update notification
  await apiRequest(`/events/${testEvent.id}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      ...testEvent,
      venue: 'Main Auditorium Hall 2',
    },
  });

  // Paginated fetch & mark one/all read
  const page1 = await apiRequest('/notifications?page=1&limit=2', {
    token: studentToken,
  });
  assert.equal(page1.status, 200);
  assert.equal(page1.json.data.notifications.length, 2);
  assert.ok(page1.json.data.totalPages >= 2);
  assert.ok(page1.json.data.unreadCount >= 3);

  const firstId = page1.json.data.notifications[0].id;
  const markOne = await apiRequest(`/notifications/${firstId}/read`, {
    method: 'PATCH',
    token: studentToken,
  });
  assert.equal(markOne.status, 200);
  assert.equal(markOne.json.data.read, true);

  const markAll = await apiRequest('/notifications/read-all', {
    method: 'PATCH',
    token: studentToken,
  });
  assert.equal(markAll.status, 200);

  const afterAllRead = await apiRequest('/notifications?unreadOnly=true', {
    token: studentToken,
  });
  assert.equal(afterAllRead.json.data.unreadCount, 0);
  assert.equal(afterAllRead.json.data.notifications.length, 0);
});

test('Reminder scheduler notifies eligible approved participants once, respects preferences, and never blocks critical alerts', async () => {
  // Event starts at 2027-12-10 10:00 AM IST -> 2027-12-10T04:30:00.000Z
  // Simulate "now" at 12 hours before start (inside 24h reminder window)
  const twelveHoursBefore = new Date('2027-12-09T16:30:00.000Z');

  // Student is not allowed to manually trigger global reminder sweep
  const studentRun = await apiRequest('/notifications/reminders/run', {
    method: 'POST',
    token: studentToken,
  });
  assert.equal(studentRun.status, 403);

  const run1 = await processEventReminders(twelveHoursBefore);
  assert.ok(run1.remindersDispatched >= 2); // Leader + Priya (both approved)

  // Immediate 2nd run inside same window sends 0 duplicates
  const run2 = await processEventReminders(twelveHoursBefore);
  assert.equal(run2.remindersDispatched, 0);

  // Unapproved student did NOT receive a reminder
  const unapprovedNotifs = await apiRequest('/notifications', {
    token: unapprovedStudentToken,
  });
  assert.equal(
    unapprovedNotifs.json.data.notifications.some(
      (n) => n.category === 'reminder'
    ),
    false
  );

  // Disable optional reminders in preferences
  const prefUpdate = await apiRequest('/notifications/preferences', {
    method: 'PATCH',
    token: studentToken,
    body: {
      inAppReminders: false,
      emailReminders: false,
    },
  });
  assert.equal(prefUpdate.status, 200);
  assert.equal(prefUpdate.json.data.preferences.inAppReminders, false);

  // Simulate 45 minutes before event (1h reminder window) -> Aarav opted out of inAppReminders so skipped
  const fortyFiveMinsBefore = new Date('2027-12-10T03:45:00.000Z');
  await processEventReminders(fortyFiveMinsBefore);

  const aaravAfterOptOut = await apiRequest('/notifications?category=reminder', {
    token: studentToken,
  });
  assert.equal(
    aaravAfterOptOut.json.data.notifications.some((n) =>
      n.title.includes('1 hour')
    ),
    false
  );

  // Critical event cancellation MUST still reach student even when optional preferences are disabled
  await apiRequest(`/events/${testEvent.id}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      ...testEvent,
      status: 'Cancelled',
    },
  });

  const aaravCritical = await apiRequest('/notifications?category=security', {
    token: studentToken,
  });
  assert.ok(
    aaravCritical.json.data.notifications.some((n) =>
      n.title.includes('Event Cancelled')
    )
  );
});
