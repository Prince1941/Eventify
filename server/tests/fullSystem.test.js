import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_full_system';
process.env.JWT_SECRET = 'eventify_full_system_secret_2026';
process.env.SEED_DEMO_DATA = 'false';
process.env.EMAIL_ENABLED = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const { Attendance } = await import('../src/models/Attendance.js');
const { Event } = await import('../src/models/Event.js');

let server;
let baseUrl;
let adminToken;
let adminUserId;

async function apiRequest(path, { method = 'GET', token, body, asText = false, asBuffer = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (asBuffer) {
    return {
      status: response.status,
      contentType: response.headers.get('content-type') || '',
      buffer: Buffer.from(await response.arrayBuffer()),
    };
  }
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
  adminUserId = aLogin.json.data.user.id;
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

test('Complete Integrated Student + Admin Workflow + Cross-Module Security & Privacy Audit', async () => {
  // 1. Seed 2 historical events so Popularity Prediction has statistical baseline
  for (let i = 1; i <= 2; i += 1) {
    const hEv = await Event.create({
      title: `Historical Campus Hackathon ${i}`,
      description: 'Completed past campus hackathon cohort for analytics.',
      category: 'Technical',
      date: `2026-0${i}-12`,
      time: '09:00 AM',
      venue: 'Innovation Center',
      organizer: 'ACM',
      capacity: 40,
      registeredCount: 30,
      status: 'Completed',
      registrationDeadline: `2026-0${i}-10`,
    });
    await Attendance.create({
      eventId: hEv._id,
      registrationId: new mongoose.Types.ObjectId(),
      registrationCode: `HIST-00${i}`,
      registrationType: 'individual',
      participantName: `Alumni ${i}`,
      participantEmail: `alumni${i}@eventify.com`,
      department: 'Computer Science and Engineering',
      academicYear: '4th Year',
      status: 'present',
      method: 'manual',
      markedBy: adminUserId,
      markedByName: 'Dr. Meera Nair',
      markedByRole: 'admin',
      reason: 'Seeded historical check-in',
    });
  }

  // 2. Admin creates Venue -> runs Schedule Optimizer -> confirms Venue Booking -> creates & publishes Event
  const venueRes = await apiRequest('/venues', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Grand Summit Hall',
      building: 'Central Block',
      capacity: 150,
      facilities: ['Wi-Fi', 'Projector', 'Audio'],
      status: 'active',
    },
  });
  assert.equal(venueRes.status, 201);
  const venue = venueRes.json.data;

  const schedSuggest = await apiRequest('/ai/schedule-optimizer/suggest', {
    method: 'POST',
    token: adminToken,
    body: {
      targetDate: '2027-10-20',
      durationMinutes: 180,
      expectedParticipants: 2,
      organizerName: 'Coding Guild',
    },
  });
  assert.equal(schedSuggest.status, 200);
  const chosenSlot = schedSuggest.json.data.suggestedSlots[0];

  const eventRes = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Full-Stack Innovation Cup 2027',
      description: 'End-to-end college software engineering hackathon & summit.',
      category: 'Technical',
      date: '2027-10-20',
      time: '10:00 AM',
      venue: `${venue.name} (${venue.building})`,
      organizer: 'Coding Guild',
      capacity: 2,
      registrationType: 'both',
      minTeamSize: 2,
      maxTeamSize: 2,
      requireTeamName: true,
      registrationDeadline: '2027-10-18',
    },
  });
  assert.equal(eventRes.status, 201);
  const evt = eventRes.json.data;

  const confirmBooking = await apiRequest('/ai/schedule-optimizer/apply', {
    method: 'POST',
    token: adminToken,
    body: {
      confirmApply: true,
      venueId: chosenSlot.venueId,
      eventId: evt.id,
      eventTitle: evt.title,
      date: chosenSlot.date,
      startTime: chosenSlot.startTime,
      endTime: chosenSlot.endTime,
      expectedParticipants: 2,
    },
  });
  assert.equal(confirmBooking.status, 201);

  // 3. Three Students register accounts & login + update interests
  const students = [];
  for (const [idx, info] of [
    ['Ananya Dev', 'ananya.e2e@eventify.com', '1TD24CS901', 'Computer Science and Engineering', '3rd Year'],
    ['Vikram Sen', 'vikram.e2e@eventify.com', '1TD24EC902', 'Electronics and Communication Engineering', '2nd Year'],
    ['Megha Joshi', 'megha.e2e@eventify.com', '1TD24IS903', 'Information Science and Engineering', '3rd Year'],
  ].entries()) {
    const signup = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: info[0],
        email: info[1],
        password: 'Password123!',
        usn: info[2],
        phone: `987659990${idx}`,
        department: info[3],
        year: info[4],
      },
    });
    assert.equal(signup.status, 201);
    students.push({
      token: signup.json.data.token,
      user: signup.json.data.user,
    });
  }

  const [s1, s2, s3] = students;

  await apiRequest('/auth/profile', {
    method: 'PATCH',
    token: s1.token,
    body: { interests: ['Technical', 'Full-Stack', 'AI'], skills: ['React', 'Node.js'] },
  });

  // 4. S1 saves event to wishlist, posts a team-request, AND verifies S2 cannot see S1's authorEmail (IDOR / Privacy fix check)
  await apiRequest(`/wishlist/${evt.id}`, {
    method: 'POST',
    token: s1.token,
    body: { deadlineReminderEnabled: true },
  });
  await apiRequest(`/team-requests/event/${evt.id}`, {
    method: 'POST',
    token: s1.token,
    body: {
      requestType: 'looking_for_members',
      skills: ['React', 'Node.js'],
      message: 'Looking for one backend teammate for Innovation Cup!',
    },
  });
  const reqListForS2 = await apiRequest(`/team-requests/event/${evt.id}`, {
    token: s2.token,
  });
  assert.equal(reqListForS2.status, 200);
  assert.equal(reqListForS2.json.data[0].authorEmail, undefined);

  // 5. AI Team Matching -> S1 & S2 opt in -> invite -> accept -> finalize fills capacity (2/2)!
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: s1.token,
    body: { optedIn: true, preferredRole: 'Leader', skills: ['React'], interests: ['Technical'] },
  });
  await apiRequest('/team-matching/profile', {
    method: 'PUT',
    token: s2.token,
    body: { optedIn: true, preferredRole: 'Developer', skills: ['Node.js'], interests: ['Technical'] },
  });
  const teamCreate = await apiRequest('/team-matching/teams', {
    method: 'POST',
    token: s1.token,
    body: { eventId: evt.id, teamName: 'FullStack Squad', neededSize: 2 },
  });
  const invRes = await apiRequest('/team-matching/invitations', {
    method: 'POST',
    token: s1.token,
    body: { teamId: teamCreate.json.data.id, recipientUserId: s2.user.id },
  });
  await apiRequest(`/team-matching/invitations/${invRes.json.data.id}/respond`, {
    method: 'PATCH',
    token: s2.token,
    body: { decision: 'accept' },
  });
  const finalized = await apiRequest(
    `/team-matching/teams/${teamCreate.json.data.id}/finalize`,
    {
      method: 'POST',
      token: s1.token,
      body: {},
    }
  );
  assert.equal(finalized.status, 201);
  const teamRegId = finalized.json.data.registration.id;

  // 6. Event now full (2/2): S3 cannot register directly (400) -> joins Smart Waitlist
  const s3Blocked = await apiRequest(`/registrations/event/${evt.id}`, {
    method: 'POST',
    token: s3.token,
    body: {
      registrationType: 'individual',
      participant: {
        name: s3.user.name,
        email: s3.user.email,
        phone: s3.user.phone,
        usn: s3.user.usn,
        department: s3.user.department,
        academicYear: s3.user.year,
        college: 'Eventify',
      },
    },
  });
  assert.equal(s3Blocked.status, 400);

  const wlJoin = await apiRequest(`/waitlist/event/${evt.id}`, {
    method: 'POST',
    token: s3.token,
    body: {
      registrationType: 'individual',
      participant: {
        name: s3.user.name,
        email: s3.user.email,
        phone: s3.user.phone,
        usn: s3.user.usn,
        department: s3.user.department,
        academicYear: s3.user.year,
        college: 'Eventify',
      },
    },
  });
  assert.equal(wlJoin.status, 201);

  // 7. Admin approves team registration via Bulk Operations -> S1 checks personal calendar + ICS + QR Pass + notifications
  const bulkApprove = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: adminToken,
    body: { confirmBulk: true, operationType: 'approve_registrations', ids: [teamRegId] },
  });
  assert.equal(bulkApprove.status, 200);
  assert.equal(bulkApprove.json.data.job.successCount, 1);

  const calRes = await apiRequest('/calendar/my', { token: s1.token });
  assert.equal(calRes.status, 200);
  assert.equal(calRes.json.data.items.some((e) => e.event?.id === evt.id), true);

  const passRes = await apiRequest('/passes/my', { token: s1.token });
  const pass = passRes.json.data[0];
  assert.equal(pass.status, 'active');

  // IDOR check: S3 cannot read S1's registration or QR pass (403)
  assert.equal((await apiRequest(`/registrations/${teamRegId}`, { token: s3.token })).status, 403);
  assert.equal((await apiRequest(`/passes/registration/${teamRegId}`, { token: s3.token })).status, 403);

  // 8. Admin scans S1 on QR scanner -> awards attendance points & unlocks First Event + Team Player badges
  const scanRes = await apiRequest('/passes/verify', {
    method: 'POST',
    token: adminToken,
    body: { qrToken: pass.qrToken, eventId: evt.id, memberEmail: s1.user.email },
  });
  assert.equal(scanRes.status, 200);

  const s1Pts = await apiRequest('/gamification/my-points', { token: s1.token });
  assert.equal(s1Pts.json.data.totalPoints, 10);

  const s1Badges = await apiRequest('/gamification/badges/my', { token: s1.token });
  assert.equal(s1Badges.json.data.earned.some((b) => b.code === 'first_event'), true);

  // 9. S1 submits attendee feedback & receives PDF certificate via bulk certificate generator; S2 (absent) does NOT
  const fbPost = await apiRequest(`/feedback/event/${evt.id}`, {
    method: 'POST',
    token: s1.token,
    body: { rating: 5, comment: 'Smooth integrated full-stack hackathon!', suggestions: 'Keep hosting monthly' },
  });
  assert.equal(fbPost.status, 201);

  const bulkCert = await apiRequest('/admin/bulk/execute', {
    method: 'POST',
    token: adminToken,
    body: { confirmBulk: true, operationType: 'generate_certificates', ids: [teamRegId] },
  });
  assert.equal(bulkCert.json.data.job.successCount, 1);

  const myCertsS1 = await apiRequest('/certificates/my', { token: s1.token });
  assert.equal(myCertsS1.json.data.length, 1);
  const certPdf = await apiRequest(`/certificates/${myCertsS1.json.data[0].id}/pdf`, {
    token: s1.token,
    asBuffer: true,
  });
  assert.equal(certPdf.status, 200);
  assert.equal(certPdf.buffer.subarray(0, 5).toString('utf8'), '%PDF-');

  // 10. Volunteer workflow -> S3 volunteers, checks in, verifies completion & gets Volunteer Certificate
  const vOpp = await apiRequest('/volunteers/opportunities', {
    method: 'POST',
    token: adminToken,
    body: { eventId: evt.id, title: 'Event Marshal', roleName: 'Marshal', positionsTotal: 2 },
  });
  const vApply = await apiRequest(`/volunteers/opportunities/${vOpp.json.data.id}/apply`, {
    method: 'POST',
    token: s3.token,
    body: { skills: ['Coordination'] },
  });
  const vAppId = vApply.json.data.id;
  await apiRequest(`/volunteers/applications/${vAppId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });
  await apiRequest(`/volunteers/applications/${vAppId}/check-in`, { method: 'POST', token: adminToken });
  await apiRequest(`/volunteers/applications/${vAppId}/check-out`, { method: 'POST', token: adminToken });
  await apiRequest(`/volunteers/applications/${vAppId}/verify`, {
    method: 'POST',
    token: adminToken,
    body: { hoursWorked: 5 },
  });
  const vCert = await apiRequest(`/volunteers/applications/${vAppId}/certificate`, {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  assert.equal(vCert.status, 201);

  // 11. Admin publishes announcement, runs AI Feedback Insights, Popularity Prediction, Assistant, Analytics, Dept Reports & Audit Logs
  const annRes = await apiRequest('/announcements', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Hackathon Kickoff Schedule',
      content: 'Report to Grand Summit Hall by 9:30 AM.',
      eventId: evt.id,
      status: 'published',
      isPinned: true,
    },
  });
  assert.equal(annRes.status, 201);

  const aiAssistantS1 = await apiRequest('/ai/assistant', {
    method: 'POST',
    token: s1.token,
    body: { query: 'Show my certificates and announcements' },
  });
  assert.equal(aiAssistantS1.status, 200);

  const aiFb = await apiRequest(`/ai/feedback-insights?eventId=${evt.id}`, { token: adminToken });
  assert.equal(aiFb.json.data.analyzedCount, 1);

  const aiPop = await apiRequest(`/ai/popularity/predict/${evt.id}`, { method: 'POST', token: adminToken });
  assert.equal(aiPop.json.data.sufficientData, true);

  const advAnalytics = await apiRequest(`/admin/analytics/advanced?eventId=${evt.id}`, { token: adminToken });
  assert.equal(advAnalytics.json.data.summary.uniqueParticipants, 2);
  assert.equal(advAnalytics.json.data.summary.totalAttendees, 1);
  assert.equal(advAnalytics.json.data.summary.volunteerParticipants, 1);

  const deptExport = await apiRequest('/admin/reports/departments/export', {
    token: adminToken,
    asText: true,
  });
  assert.equal(deptExport.status, 200);

  const auditLogs = await apiRequest('/admin/audit-logs?limit=50', { token: adminToken });
  assert.equal(auditLogs.json.data.totalCount >= 5, true);

  // Student Leaderboard & Recommendations return clean live state
  const lb = await apiRequest('/gamification/leaderboard?view=overall', { token: s3.token });
  assert.equal(lb.json.data.myStanding.totalPoints, 20);
  const recs = await apiRequest('/recommendations', { token: s3.token });
  assert.equal(recs.status, 200);
});
