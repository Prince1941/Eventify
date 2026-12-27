import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_engagement';
process.env.JWT_SECRET = 'eventify_engagement_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';
process.env.EMAIL_ENABLED = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const { User } = await import('../src/models/User.js');
const { Notification } = await import('../src/models/Notification.js');
const { PointTransaction } = await import('../src/models/PointTransaction.js');

let server;
let baseUrl;
let adminToken;
let organizerToken;
let unauthorizedOrgToken;
let s1Token;
let s2Token;
let s1User;
let s2User;
let testEvent;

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

  const r1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Siddharth Nair',
      email: 'sid.eng@eventify.com',
      password: 'Password123!',
      usn: '1TD24CS601',
      phone: '9876566601',
      department: 'Computer Science and Engineering',
      year: '3rd Year',
    },
  });
  s1Token = r1.json.data.token;
  s1User = r1.json.data.user;

  const r2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Tanya Kapoor',
      email: 'tanya.eng@eventify.com',
      password: 'Password123!',
      usn: '1TD24EC602',
      phone: '9876566602',
      department: 'Electronics and Communication Engineering',
      year: '2nd Year',
    },
  });
  s2Token = r2.json.data.token;
  s2User = r2.json.data.user;

  const evRes = await apiRequest('/events', {
    method: 'POST',
    token: adminToken,
    body: {
      title: 'Campus Innovation Fest 2027',
      description: 'Flagship multi-track campus tech & team innovation fest.',
      category: 'Technical',
      date: '2027-04-15',
      time: '09:00 AM',
      venue: 'Innovation Arena',
      organizer: 'Tech Guild',
      capacity: 60,
      registrationType: 'both',
      minTeamSize: 2,
      maxTeamSize: 4,
      requireTeamName: true,
      registrationDeadline: '2027-04-12',
    },
  });
  testEvent = evRes.json.data;

  // Create scoped organizer for testEvent
  const orgHash = await bcrypt.hash('OrgEng123!', 10);
  await User.create({
    name: 'Prof. Vikram',
    email: 'vikram.org@eventify.com',
    passwordHash: orgHash,
    role: 'organizer',
    managedEventIds: [testEvent.id],
    department: 'Computer Science and Engineering',
  });
  const orgLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'vikram.org@eventify.com', password: 'OrgEng123!' },
  });
  organizerToken = orgLogin.json.data.token;

  // Create unauthorized organizer (manages no events)
  await User.create({
    name: 'Prof. Unscoped',
    email: 'unscoped.org@eventify.com',
    passwordHash: orgHash,
    role: 'organizer',
    managedEventIds: [],
    department: 'Mechanical Engineering',
  });
  const unOrgLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'unscoped.org@eventify.com', password: 'OrgEng123!' },
  });
  unauthorizedOrgToken = unOrgLogin.json.data.token;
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

test('Modules 1 & 2 (Leaderboard & Badges): attendance-only points, configurable rules, views, privacy & badge auto/manual awards', async () => {
  // Admin configures custom point rules
  const cfgRes = await apiRequest('/gamification/config', {
    method: 'PATCH',
    token: adminToken,
    body: {
      attendancePoints: 15,
      volunteerPoints: 25,
      competitionWinnerPoints: 60,
      challengePoints: 35,
      currentSemester: '2027-S1',
    },
  });
  assert.equal(cfgRes.status, 200);
  assert.equal(cfgRes.json.data.attendancePoints, 15);

  // Student 1 submits & Admin approves a team registration -> ZERO points merely for registration!
  const regRes = await apiRequest(`/registrations/event/${testEvent.id}`, {
    method: 'POST',
    token: s1Token,
    body: {
      registrationType: 'team',
      teamName: 'Syntax Titans',
      teamLeader: {
        name: s1User.name,
        email: s1User.email,
        phone: s1User.phone,
        usn: s1User.usn,
        department: s1User.department,
        academicYear: s1User.year,
        college: 'Eventify Tech',
      },
      members: [
        {
          name: s2User.name,
          email: s2User.email,
          phone: s2User.phone,
          usn: s2User.usn,
          department: s2User.department,
          academicYear: s2User.year,
          college: 'Eventify Tech',
        },
      ],
    },
  });
  const regId = regRes.json.data.id;

  await apiRequest(`/registrations/${regId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'approved' },
  });

  const prePts = await apiRequest('/gamification/my-points', { token: s1Token });
  assert.equal(prePts.json.data.totalPoints, 0);

  // Organizer checks in Student 1 via QR pass -> awards 15 attendance points & unlocks First Event + Team Player badges!
  const passRes = await apiRequest('/passes/my', { token: s1Token });
  const pass = passRes.json.data[0];

  const scanRes = await apiRequest('/passes/verify', {
    method: 'POST',
    token: organizerToken,
    body: {
      qrToken: pass.qrToken,
      eventId: testEvent.id,
      memberEmail: s1User.email,
    },
  });
  assert.equal(scanRes.status, 200);

  // Re-marking manual attendance for same student/event must NOT award duplicate attendance points
  await apiRequest(`/attendance/event/${testEvent.id}`, {
    method: 'POST',
    token: adminToken,
    body: {
      registrationId: regId,
      participantEmail: s1User.email,
      status: 'present',
      reason: 'Confirming attendance log',
    },
  });

  const postPts = await apiRequest('/gamification/my-points', { token: s1Token });
  assert.equal(postPts.json.data.totalPoints, 15);
  const attTxCount = await PointTransaction.countDocuments({
    userId: s1User.id,
    sourceType: 'attendance',
    eventId: testEvent.id,
  });
  assert.equal(attTxCount, 1);

  // Check auto badges earned by s1 + badge notifications
  const badgesRes = await apiRequest('/gamification/badges/my', {
    token: s1Token,
  });
  assert.equal(badgesRes.status, 200);
  const earnedCodes = badgesRes.json.data.earned.map((b) => b.code);
  assert.equal(earnedCodes.includes('first_event'), true);
  assert.equal(earnedCodes.includes('team_player'), true);
  assert.equal(
    badgesRes.json.data.locked.some((b) => b.code === 'super_volunteer'),
    true
  );

  const badgeNotifs = await Notification.countDocuments({
    userId: s1User.id,
    type: 'badge',
  });
  assert.equal(badgeNotifs >= 2, true);

  // Admin awards Competition Winner points (+60) -> duplicate award blocked (409) & Competition Winner badge unlocks!
  const winRes = await apiRequest('/gamification/points/award', {
    method: 'POST',
    token: adminToken,
    body: {
      email: s1User.email,
      sourceType: 'competition',
      eventId: testEvent.id,
      reason: '1st Place Hackathon Winner',
    },
  });
  assert.equal(winRes.status, 201);
  assert.equal(winRes.json.data.points, 60);

  const dupWin = await apiRequest('/gamification/points/award', {
    method: 'POST',
    token: adminToken,
    body: {
      email: s1User.email,
      sourceType: 'competition',
      eventId: testEvent.id,
      reason: 'Duplicate attempt',
    },
  });
  assert.equal(dupWin.status, 409);

  // Privacy test: s1 hides name & department -> s2 sees masked entry; Admin still sees real name
  await apiRequest('/gamification/privacy', {
    method: 'PATCH',
    token: s1Token,
    body: { showName: false, showDepartment: false },
  });

  const lbForS2 = await apiRequest('/gamification/leaderboard?view=overall', {
    token: s2Token,
  });
  const s1RowForS2 = lbForS2.json.data.entries.find((e) => e.userId === s1User.id);
  assert.notEqual(s1RowForS2.displayName, 'Siddharth Nair');
  assert.equal(s1RowForS2.department, 'Private');
  assert.equal(s1RowForS2.totalPoints, 75);

  const lbDept = await apiRequest(
    '/gamification/leaderboard?view=department&department=Computer%20Science%20and%20Engineering',
    { token: adminToken }
  );
  assert.equal(
    lbDept.json.data.entries.some((e) => e.displayName === 'Siddharth Nair'),
    true
  );

  // Verify partial privacy update preserves showName: false when updating only showDepartment: true
  const partialPriv = await apiRequest('/gamification/privacy', {
    method: 'PATCH',
    token: s1Token,
    body: { showDepartment: true },
  });
  assert.equal(partialPriv.status, 200);
  assert.equal(partialPriv.json.data.showName, false);
  assert.equal(partialPriv.json.data.showDepartment, true);

  // Verify monthly & semester leaderboard filters + point transaction history
  const curMonth = new Date().toISOString().slice(0, 7);
  const lbMonthly = await apiRequest(
    `/gamification/leaderboard?view=monthly&month=${curMonth}`,
    { token: s1Token }
  );
  assert.equal(lbMonthly.json.data.myStanding.totalPoints, 75);

  const lbOtherMonth = await apiRequest(
    '/gamification/leaderboard?view=monthly&month=2021-01',
    { token: s1Token }
  );
  assert.equal(lbOtherMonth.json.data.myStanding.totalPoints, 0);

  const lbSem = await apiRequest(
    '/gamification/leaderboard?view=semester&semester=2027-S1',
    { token: s1Token }
  );
  assert.equal(lbSem.json.data.myStanding.totalPoints, 75);

  const s1History = await apiRequest('/gamification/my-points', { token: s1Token });
  assert.equal(s1History.json.data.transactions.length, 2);
  assert.deepEqual(
    s1History.json.data.transactions.map((t) => t.sourceType).sort(),
    ['attendance', 'competition']
  );

  // Admin creates, deactivates, activates & manually awards custom badge with reason
  const customBadge = await apiRequest('/gamification/badges', {
    method: 'POST',
    token: adminToken,
    body: {
      name: 'Campus Mentor',
      description: 'Recognized for mentoring freshman teams.',
      criteriaType: 'manual',
    },
  });
  assert.equal(customBadge.status, 201);
  const badgeId = customBadge.json.data.id;

  await apiRequest(`/gamification/badges/${badgeId}`, {
    method: 'PUT',
    token: adminToken,
    body: { isActive: false },
  });

  const awardInactive = await apiRequest(`/gamification/badges/${badgeId}/award`, {
    method: 'POST',
    token: adminToken,
    body: { email: s2User.email, reason: 'Helped teams' },
  });
  assert.equal(awardInactive.status, 400);

  await apiRequest(`/gamification/badges/${badgeId}`, {
    method: 'PUT',
    token: adminToken,
    body: { isActive: true },
  });

  const awardOk = await apiRequest(`/gamification/badges/${badgeId}/award`, {
    method: 'POST',
    token: adminToken,
    body: { email: s2User.email, reason: 'Guided 3 junior squads cleanly' },
  });
  assert.equal(awardOk.status, 201);

  // Duplicate manual badge award prevented (409)
  const dupBadgeAward = await apiRequest(`/gamification/badges/${badgeId}/award`, {
    method: 'POST',
    token: adminToken,
    body: { email: s2User.email, reason: 'Second attempt' },
  });
  assert.equal(dupBadgeAward.status, 409);
});

test('Module 3 (Volunteer Management, Attendance & Volunteer Certificates): full lifecycle & integrity checks', async () => {
  // Admin creates Volunteer Opportunity
  const oppRes = await apiRequest('/volunteers/opportunities', {
    method: 'POST',
    token: adminToken,
    body: {
      eventId: testEvent.id,
      title: 'Hackathon Stage & Desk Coordinator',
      roleName: 'Stage Lead',
      description: 'Coordinate speaker transitions and badge checks.',
      responsibilities: ['Manage stage cue', 'Assist judges'],
      requiredSkills: ['Communication', 'Event Ops'],
      positionsTotal: 2,
      shifts: [
        {
          shiftName: 'Morning Shift',
          date: '2027-04-15',
          startTime: '09:00 AM',
          endTime: '01:00 PM',
          capacity: 2,
        },
      ],
      applicationDeadline: '2027-04-14',
    },
  });
  assert.equal(oppRes.status, 201);
  const oppId = oppRes.json.data.id;

  // Student 2 applies; duplicate application returns 409
  const applyRes = await apiRequest(`/volunteers/opportunities/${oppId}/apply`, {
    method: 'POST',
    token: s2Token,
    body: {
      skills: ['Communication', 'Stage Ops'],
      experience: 'Hosted 2 orientation workshops',
      preferredShift: 'Morning Shift',
    },
  });
  assert.equal(applyRes.status, 201);
  const appId = applyRes.json.data.id;

  const dupApply = await apiRequest(`/volunteers/opportunities/${oppId}/apply`, {
    method: 'POST',
    token: s2Token,
    body: { skills: ['Communication'] },
  });
  assert.equal(dupApply.status, 409);

  // Admin approves & assigns shift; Student 2 accepts shift
  const approveRes = await apiRequest(
    `/volunteers/applications/${appId}/review`,
    {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'approved' },
    }
  );
  assert.equal(approveRes.status, 200);

  const assignRes = await apiRequest(
    `/volunteers/applications/${appId}/assign`,
    {
      method: 'PATCH',
      token: adminToken,
      body: {
        shiftName: 'Morning Shift',
        shiftDate: '2027-04-15',
        shiftTime: '09:00 AM - 01:00 PM',
      },
    }
  );
  assert.equal(assignRes.status, 200);

  const acceptShift = await apiRequest(
    `/volunteers/applications/${appId}/respond`,
    {
      method: 'PATCH',
      token: s2Token,
      body: { decision: 'accept' },
    }
  );
  assert.equal(acceptShift.status, 200);
  assert.equal(acceptShift.json.data.status, 'accepted');

  // Certificate BEFORE verified completion rejected (403)
  const earlyCert = await apiRequest(
    `/volunteers/applications/${appId}/certificate`,
    {
      method: 'POST',
      token: adminToken,
      body: {},
    }
  );
  assert.equal(earlyCert.status, 403);

  // Scoped organizer checks in Student 2 -> duplicate check-in blocked (409)
  const checkIn1 = await apiRequest(
    `/volunteers/applications/${appId}/check-in`,
    { method: 'POST', token: organizerToken }
  );
  assert.equal(checkIn1.status, 200);

  const checkInDup = await apiRequest(
    `/volunteers/applications/${appId}/check-in`,
    { method: 'POST', token: organizerToken }
  );
  assert.equal(checkInDup.status, 409);

  const checkOutRes = await apiRequest(
    `/volunteers/applications/${appId}/check-out`,
    { method: 'POST', token: organizerToken }
  );
  assert.equal(checkOutRes.status, 200);

  // Organizer verifies completion -> awards +25 volunteer points & unlocks Super Volunteer badge!
  const verifyRes = await apiRequest(
    `/volunteers/applications/${appId}/verify`,
    {
      method: 'POST',
      token: organizerToken,
      body: { hoursWorked: 4, note: 'Handled morning keynote stage impeccably' },
    }
  );
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.json.data.completionVerified, true);

  // Admin audit correction logs hours & reason
  const auditFix = await apiRequest(
    `/volunteers/applications/${appId}/correct`,
    {
      method: 'PATCH',
      token: adminToken,
      body: { hoursWorked: 4.5, reason: 'Added 30m early stage setup time' },
    }
  );
  assert.equal(auditFix.status, 200);
  assert.equal(auditFix.json.data.hoursWorked, 4.5);

  // Verify s2 received volunteer leaderboard points (25) & Super Volunteer badge
  const s2Pts = await apiRequest('/gamification/my-points', { token: s2Token });
  assert.equal(s2Pts.json.data.totalPoints, 25);

  const s2Badges = await apiRequest('/gamification/badges/my', {
    token: s2Token,
  });
  assert.equal(
    s2Badges.json.data.earned.some((b) => b.code === 'super_volunteer'),
    true
  );

  // Admin issues Volunteer Certificate -> includes volunteerRole, downloads valid PDF, blocks duplicate (409)
  const vCert = await apiRequest(
    `/volunteers/applications/${appId}/certificate`,
    {
      method: 'POST',
      token: adminToken,
      body: {},
    }
  );
  assert.equal(vCert.status, 201);
  assert.equal(vCert.json.data.certificateCategory, 'volunteer');
  assert.equal(vCert.json.data.volunteerRole, 'Stage Lead');

  const dupVCert = await apiRequest(
    `/volunteers/applications/${appId}/certificate`,
    {
      method: 'POST',
      token: adminToken,
      body: {},
    }
  );
  assert.equal(dupVCert.status, 409);

  const pdfRes = await apiRequest(
    `/certificates/${vCert.json.data.id}/pdf`,
    { token: s2Token, asBuffer: true }
  );
  assert.equal(pdfRes.status, 200);
  assert.match(pdfRes.contentType, /application\/pdf/);
  assert.equal(pdfRes.buffer.subarray(0, 5).toString('utf8'), '%PDF-');

  // Export Volunteer CSV
  const csvRes = await apiRequest('/volunteers/export', {
    token: adminToken,
    asText: true,
  });
  assert.equal(csvRes.status, 200);
  assert.match(csvRes.text, /Tanya Kapoor/);
  assert.match(csvRes.text, /Stage Lead/);

  // Public certificate verification + revoke/reissue support for Volunteer Certificate
  const verifyPub = await apiRequest(
    `/certificates/verify/${encodeURIComponent(vCert.json.data.certificateCode)}`
  );
  assert.equal(verifyPub.status, 200);
  assert.equal(verifyPub.json.data.valid, true);
  assert.equal(verifyPub.json.data.certificateCategory, 'volunteer');
  assert.equal(verifyPub.json.data.volunteerRole, 'Stage Lead');

  const revokeVCert = await apiRequest(
    `/certificates/${vCert.json.data.id}/revoke`,
    {
      method: 'POST',
      token: adminToken,
      body: { reason: 'Typo in signatory name' },
    }
  );
  assert.equal(revokeVCert.status, 200);

  const reissueVCert = await apiRequest(
    `/certificates/${vCert.json.data.id}/reissue`,
    {
      method: 'POST',
      token: adminToken,
      body: { reason: 'Corrected signatory title' },
    }
  );
  assert.equal(reissueVCert.status, 200);
  assert.equal(reissueVCert.json.data.status, 'active');

  // Re-verifying completed volunteer blocked (409) & review cannot revert completed -> rejected
  const dupVerify = await apiRequest(`/volunteers/applications/${appId}/verify`, {
    method: 'POST',
    token: organizerToken,
    body: {},
  });
  assert.equal(dupVerify.status, 409);

  const revertCompleted = await apiRequest(
    `/volunteers/applications/${appId}/review`,
    {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'rejected' },
    }
  );
  assert.equal(revertCompleted.status, 400);
});

test('Engagement Security & RBAC: students blocked from point/badge/volunteer admin actions; unscoped organizers blocked', async () => {
  // Create a fresh opportunity & student 1 application for rejection + RBAC tests
  const opp2 = await apiRequest('/volunteers/opportunities', {
    method: 'POST',
    token: adminToken,
    body: {
      eventId: testEvent.id,
      title: 'Registration Help Desk',
      roleName: 'Desk Volunteer',
      positionsTotal: 1,
      applicationDeadline: '2027-04-14',
    },
  });
  assert.equal(opp2.status, 201);

  const s1Apply = await apiRequest(
    `/volunteers/opportunities/${opp2.json.data.id}/apply`,
    {
      method: 'POST',
      token: s1Token,
      body: { skills: ['Helpdesk'] },
    }
  );
  assert.equal(s1Apply.status, 201);
  const s1AppId = s1Apply.json.data.id;

  // Students CANNOT modify points config, award points, create/award badges, or approve/verify own volunteering
  assert.equal(
    (
      await apiRequest('/gamification/config', {
        method: 'PATCH',
        token: s1Token,
        body: { attendancePoints: 999 },
      })
    ).status,
    403
  );
  assert.equal(
    (
      await apiRequest('/gamification/points/award', {
        method: 'POST',
        token: s1Token,
        body: { email: s1User.email, points: 500, reason: 'Hack myself points' },
      })
    ).status,
    403
  );
  assert.equal(
    (
      await apiRequest('/gamification/badges', {
        method: 'POST',
        token: s1Token,
        body: { name: 'Fake Badge', description: 'Should fail' },
      })
    ).status,
    403
  );
  assert.equal(
    (
      await apiRequest(`/volunteers/applications/${s1AppId}/review`, {
        method: 'PATCH',
        token: s1Token,
        body: { status: 'approved' },
      })
    ).status,
    403
  );
  assert.equal(
    (
      await apiRequest(`/volunteers/applications/${s1AppId}/check-in`, {
        method: 'POST',
        token: s1Token,
      })
    ).status,
    403
  );
  assert.equal(
    (
      await apiRequest(`/volunteers/applications/${s1AppId}/verify`, {
        method: 'POST',
        token: s1Token,
        body: {},
      })
    ).status,
    403
  );
  assert.equal(
    (
      await apiRequest(`/volunteers/applications/${s1AppId}/certificate`, {
        method: 'POST',
        token: s1Token,
        body: {},
      })
    ).status,
    403
  );

  // Admin rejects s1's application; rejected application cannot check in or earn certificate
  const rejRes = await apiRequest(`/volunteers/applications/${s1AppId}/review`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'rejected', note: 'Position reserved' },
  });
  assert.equal(rejRes.status, 200);
  assert.equal(rejRes.json.data.status, 'rejected');

  // Unscoped organizer CANNOT check in or verify completion for an event they do not manage
  const unOrgCheckIn = await apiRequest(
    `/volunteers/applications/${s1AppId}/check-in`,
    { method: 'POST', token: unauthorizedOrgToken }
  );
  assert.equal(unOrgCheckIn.status, 403);

  const unOrgVerify = await apiRequest(
    `/volunteers/applications/${s1AppId}/verify`,
    { method: 'POST', token: unauthorizedOrgToken, body: {} }
  );
  assert.equal(unOrgVerify.status, 403);
});
