import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_colleges';
process.env.JWT_SECRET = 'eventify_colleges_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const { College } = await import('../src/models/College.js');
const { CollegeAuditLog } = await import('../src/models/CollegeAuditLog.js');
const { CollegeSubmission } = await import('../src/models/CollegeSubmission.js');
const { Event } = await import('../src/models/Event.js');
const { Notification } = await import('../src/models/Notification.js');
const { notifyAdminsOfNewCollegeSubmission } = await import(
  '../src/services/collegeService.js'
);
const {
  generateUniqueCollegeCode,
  normalizeCollegeLocation,
  normalizeCollegeText,
} = await import('../src/utils/collegeNormalization.js');

let server;
let baseUrl;
let adminToken;
let verifiedRvce;
let verifiedXavierMumbai;
let verifiedXavierKolkata;
let testEventId;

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

async function seedVerifiedCollege({ aisheCode, name, state, city }) {
  const loc = normalizeCollegeLocation(state, city);
  return College.create({
    collegeCode: generateUniqueCollegeCode(aisheCode),
    aisheCode,
    name,
    normalizedName: normalizeCollegeText(name),
    state: loc.state,
    normalizedState: loc.normalizedState,
    city: loc.city,
    normalizedCity: loc.normalizedCity,
    source: 'AISHE Directory Test Subset',
    verificationStatus: 'verified',
    isActive: true,
  });
}

before(async () => {
  await connectDatabase(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();
  await seedDatabaseIfEmpty();

  verifiedRvce = await seedVerifiedCollege({
    aisheCode: 'C-01269',
    name: 'R.V. College of Engineering',
    state: 'Karnataka',
    city: 'Bengaluru Urban',
  });
  verifiedXavierMumbai = await seedVerifiedCollege({
    aisheCode: 'C-33555',
    name: "St. Xavier's College",
    state: 'Maharashtra',
    city: 'Mumbai',
  });
  verifiedXavierKolkata = await seedVerifiedCollege({
    aisheCode: 'C-11888',
    name: "St. Xavier's College",
    state: 'West Bengal',
    city: 'Kolkata',
  });

  const evt = await Event.create({
    title: 'Inter-College Tech Summit',
    description: 'Testing college-wise registration participation tracking.',
    category: 'Technical',
    date: '2027-04-10',
    time: '09:30 AM',
    venue: 'Main Block',
    organizer: 'Eventify Council',
    capacity: 100,
    registrationType: 'individual',
    status: 'Upcoming',
  });
  testEventId = evt._id.toString();

  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });

  const adminLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventify.com', password: 'admin123' },
  });
  adminToken = adminLogin.json.data.token;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('States, cities lookup & partial case-insensitive college search work cleanly', async () => {
  const statesRes = await apiRequest('/colleges/states');
  assert.equal(statesRes.status, 200);
  assert.equal(statesRes.json.data.states.length, 36);

  const citiesRes = await apiRequest('/colleges/cities?state=Karnataka');
  assert.equal(citiesRes.status, 200);
  assert.ok(citiesRes.json.data.cities.includes('Bengaluru Urban'));

  // Requires >= 2 chars
  const tooShort = await apiRequest(
    '/colleges/search?state=Karnataka&city=Bengaluru%20Urban&q=r'
  );
  assert.equal(tooShort.status, 200);
  assert.equal(tooShort.json.data.colleges.length, 0);

  // Partial & mixed-case search (Scenarios 2 & 3)
  const partialRes = await apiRequest(
    '/colleges/search?state=Karnataka&city=Bengaluru%20Urban&q=rV%20cOLlEgE'
  );
  assert.equal(partialRes.status, 200);
  assert.equal(partialRes.json.data.colleges.length, 1);
  assert.equal(
    partialRes.json.data.colleges[0].name,
    'R.V. College of Engineering'
  );
});

test('Scenario 1 & 4: Verified college signup succeeds; mismatched state/city manipulated API request is rejected', async () => {
  // Scenario 4: Manipulated state/city vs verified collegeId rejected
  const tampered = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Manipulated Student',
      email: 'tampered.col@eventify.com',
      password: 'Password@123',
      phone: '9876543201',
      state: 'Maharashtra',
      city: 'Pune',
      collegeSelectionType: 'verified_directory',
      collegeId: verifiedRvce._id.toString(),
      collegeVerificationStatus: 'verified', // Must be ignored/validated server-side
    },
  });
  assert.equal(tampered.status, 400);

  // Scenario 1: Valid verified college selection
  const signup = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Ananya Rao',
      email: 'ananya.col@eventify.com',
      password: 'Password@123',
      phone: '9876543210',
      usn: '1RV24CS001',
      department: 'Computer Science and Engineering',
      year: '2nd Year',
      state: 'Karnataka',
      city: 'Bengaluru Urban',
      collegeSelectionType: 'verified_directory',
      collegeId: verifiedRvce._id.toString(),
    },
  });
  assert.equal(signup.status, 201);
  const user = signup.json.data.user;
  assert.equal(user.state, 'Karnataka');
  assert.equal(user.city, 'Bengaluru Urban');
  assert.equal(user.collegeId, verifiedRvce._id.toString());
  assert.equal(user.collegeName, 'R.V. College of Engineering');
  assert.equal(user.collegeSelectionType, 'verified_directory');
  assert.equal(user.collegeVerificationStatus, 'verified');

  // Register event & verify participation links verified collegeId
  const regRes = await apiRequest(`/registrations/event/${testEventId}`, {
    method: 'POST',
    token: signup.json.data.token,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Ananya Rao',
        email: 'ananya.col@eventify.com',
        phone: '9876543210',
        usn: '1RV24CS001',
        department: 'Computer Science and Engineering',
        academicYear: '2nd Year',
        college: 'R.V. College of Engineering',
      },
    },
  });
  assert.equal(regRes.status, 201);
  assert.equal(
    regRes.json.data.participant.collegeId,
    verifiedRvce._id.toString()
  );
  assert.equal(regRes.json.data.participant.collegeVerificationStatus, 'verified');
});

test('Scenarios 5, 6, 7, 10, 11: Unlisted custom submission deduplication, admin approval, student status sync & searchable directory', async () => {
  // Scenario 5: First student submits unlisted college
  const s1 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Karan Mehta',
      email: 'karan.custom@eventify.com',
      password: 'Password@123',
      phone: '9876543202',
      state: 'Karnataka',
      city: 'Bengaluru Urban',
      collegeSelectionType: 'custom_pending',
      customCollegeName: 'Atria Innovation Institute, Bengaluru',
    },
  });
  assert.equal(s1.status, 201);
  assert.equal(s1.json.data.user.collegeSelectionType, 'custom_pending');
  assert.equal(s1.json.data.user.collegeVerificationStatus, 'pending');
  assert.equal(s1.json.data.user.collegeId, null);

  // Confirm NOT automatically inserted into verified College directory
  const searchBefore = await apiRequest(
    '/colleges/search?state=Karnataka&city=Bengaluru%20Urban&q=Atria'
  );
  assert.equal(searchBefore.json.data.colleges.length, 0);

  // Check similar college API surfaces pending match
  const similar = await apiRequest(
    '/colleges/similar?state=Karnataka&city=Bengaluru%20Urban&name=Atria%20Innovation'
  );
  assert.equal(similar.status, 200);
  assert.equal(similar.json.data.pendingMatches.length, 1);

  // Scenario 6: Second student submits same unlisted college with different casing/punctuation
  const s2 = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Divya Shetty',
      email: 'divya.custom@eventify.com',
      password: 'Password@123',
      phone: '9876543203',
      state: 'Karnataka',
      city: 'Bengaluru Urban',
      collegeSelectionType: 'custom_pending',
      customCollegeName: 'atria innovation institute bengaluru',
    },
  });
  assert.equal(s2.status, 201);
  assert.equal(
    s2.json.data.user.collegeSubmissionId,
    s1.json.data.user.collegeSubmissionId
  );

  // Security check: student cannot call admin approve endpoint
  const studentApprove = await apiRequest(
    `/colleges/admin/submissions/${s1.json.data.user.collegeSubmissionId}/approve`,
    { method: 'POST', token: s1.json.data.token }
  );
  assert.equal(studentApprove.status, 403);

  // Pending submissions list shows 2 associated students on 1 deduplicated submission
  const pendingList = await apiRequest(
    '/colleges/admin/submissions?status=pending',
    { token: adminToken }
  );
  assert.equal(pendingList.status, 200);
  const sub = pendingList.json.data.items.find(
    (i) => i.id === s1.json.data.user.collegeSubmissionId
  );
  assert.ok(sub);
  assert.equal(sub.associatedStudentCount, 2);

  // Scenario 7: Admin approves submission
  const approveRes = await apiRequest(
    `/colleges/admin/submissions/${sub.id}/approve`,
    { method: 'POST', token: adminToken }
  );
  assert.equal(approveRes.status, 200);
  const newCollegeId = approveRes.json.data.college.id;
  assert.ok(newCollegeId);

  // Scenario 10: Both students now see verified status & linked collegeId
  const s1Me = await apiRequest('/auth/me', { token: s1.json.data.token });
  const s2Me = await apiRequest('/auth/me', { token: s2.json.data.token });
  assert.equal(s1Me.json.data.user.collegeVerificationStatus, 'verified');
  assert.equal(s1Me.json.data.user.collegeId, newCollegeId);
  assert.equal(s2Me.json.data.user.collegeVerificationStatus, 'verified');
  assert.equal(s2Me.json.data.user.collegeId, newCollegeId);

  // Scenario 11: Newly approved college becomes searchable in autocomplete
  const searchAfter = await apiRequest(
    '/colleges/search?state=Karnataka&city=Bengaluru%20Urban&q=Atria'
  );
  assert.equal(searchAfter.status, 200);
  assert.equal(searchAfter.json.data.colleges.length, 1);
  assert.equal(searchAfter.json.data.colleges[0].id, newCollegeId);
});

test('Scenarios 8 & 9: Admin rejection preserves student info with reason; merge links students to target verified college', async () => {
  // Scenario 8: Rejection
  const sReject = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Nikhil Verma',
      email: 'nikhil.reject@eventify.com',
      password: 'Password@123',
      phone: '9876543204',
      state: 'Karnataka',
      city: 'Bengaluru Urban',
      collegeSelectionType: 'custom_pending',
      customCollegeName: 'Unknown Test Academy',
    },
  });
  const rejSubId = sReject.json.data.user.collegeSubmissionId;

  // Missing reason rejected
  const missingReason = await apiRequest(
    `/colleges/admin/submissions/${rejSubId}/reject`,
    { method: 'POST', token: adminToken, body: { reason: '' } }
  );
  assert.equal(missingReason.status, 400);

  const rejectRes = await apiRequest(
    `/colleges/admin/submissions/${rejSubId}/reject`,
    {
      method: 'POST',
      token: adminToken,
      body: { reason: 'Unable to verify accredited institution in Bengaluru.' },
    }
  );
  assert.equal(rejectRes.status, 200);

  // Submission preserved & student retains manually entered college details + rejected status
  const preservedSub = await CollegeSubmission.findById(rejSubId);
  assert.equal(preservedSub.status, 'rejected');
  const sRejectMe = await apiRequest('/auth/me', {
    token: sReject.json.data.token,
  });
  assert.equal(sRejectMe.json.data.user.collegeVerificationStatus, 'rejected');
  assert.equal(
    sRejectMe.json.data.user.collegeName,
    'Unknown Test Academy'
  );
  assert.match(
    sRejectMe.json.data.user.collegeRejectionReason,
    /Unable to verify/
  );

  // Rejected student can re-select a verified college without touching login credentials
  const updateRes = await apiRequest('/auth/profile', {
    method: 'PATCH',
    token: sReject.json.data.token,
    body: {
      state: 'Karnataka',
      city: 'Bengaluru Urban',
      collegeSelectionType: 'verified_directory',
      collegeId: verifiedRvce._id.toString(),
    },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.json.data.user.collegeVerificationStatus, 'verified');
  assert.equal(
    updateRes.json.data.user.collegeId,
    verifiedRvce._id.toString()
  );

  // Scenario 9: Merge duplicate submission
  const sMerge = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Pooja Iyer',
      email: 'pooja.merge@eventify.com',
      password: 'Password@123',
      phone: '9876543205',
      state: 'Karnataka',
      city: 'Bengaluru Urban',
      collegeSelectionType: 'custom_pending',
      customCollegeName: 'RV Engineering College Bangalore',
    },
  });
  const mergeSubId = sMerge.json.data.user.collegeSubmissionId;

  const mergeRes = await apiRequest(
    `/colleges/admin/submissions/${mergeSubId}/merge`,
    {
      method: 'POST',
      token: adminToken,
      body: { targetCollegeId: verifiedRvce._id.toString() },
    }
  );
  assert.equal(mergeRes.status, 200);

  const sMergeMe = await apiRequest('/auth/me', { token: sMerge.json.data.token });
  assert.equal(sMergeMe.json.data.user.collegeVerificationStatus, 'verified');
  assert.equal(sMergeMe.json.data.user.collegeId, verifiedRvce._id.toString());
  assert.equal(
    sMergeMe.json.data.user.collegeName,
    'R.V. College of Engineering'
  );
});

test('Scenarios 12 & 13 & Phase 7 Analytics: Existing accounts work and same-named colleges in different cities stay distinct', async () => {
  // Scenario 12 & 13: Legacy demo student still logs in cleanly
  const legacyLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'student@eventify.com', password: 'student123' },
  });
  assert.equal(legacyLogin.status, 200);
  assert.ok(legacyLogin.json.data.token);

  // Sign up students under same college name in two different cities (Mumbai vs Kolkata)
  const mumRes = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Mumbai Xavier Student',
      email: 'mum.xavier@eventify.com',
      password: 'Password@123',
      phone: '9876543206',
      state: 'Maharashtra',
      city: 'Mumbai',
      collegeSelectionType: 'verified_directory',
      collegeId: verifiedXavierMumbai._id.toString(),
    },
  });
  assert.equal(mumRes.status, 201);

  const kolRes = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Kolkata Xavier Student',
      email: 'kol.xavier@eventify.com',
      password: 'Password@123',
      phone: '9876543207',
      state: 'West Bengal',
      city: 'Kolkata',
      collegeSelectionType: 'verified_directory',
      collegeId: verifiedXavierKolkata._id.toString(),
    },
  });
  assert.equal(kolRes.status, 201);

  const analyticsRes = await apiRequest('/colleges/admin/analytics', {
    token: adminToken,
  });
  assert.equal(analyticsRes.status, 200);
  const breakdown = analyticsRes.json.data.verifiedCollegesBreakdown;

  const mumEntry = breakdown.find(
    (c) => c.collegeId === verifiedXavierMumbai._id.toString()
  );
  const kolEntry = breakdown.find(
    (c) => c.collegeId === verifiedXavierKolkata._id.toString()
  );
  assert.ok(mumEntry);
  assert.ok(kolEntry);
  assert.equal(mumEntry.city, 'Mumbai');
  assert.equal(kolEntry.city, 'Kolkata');
  assert.equal(mumEntry.studentCount, 1);
  assert.equal(kolEntry.studentCount, 1);

  // Confirm audit logs exist for create/approve/reject/merge
  const auditCount = await CollegeAuditLog.countDocuments();
  assert.ok(auditCount >= 4);
});

test('Admin receives deduplicated COLLEGE_SUBMISSION notification on custom college submission & not on failed/duplicate requests', async () => {
  // Failed signup (invalid password/duplicate email) must NOT emit notification or phantom submission
  const beforeSubCount = await CollegeSubmission.countDocuments();
  const failedRes = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Failed Signup',
      email: 'student@eventify.com', // duplicate email
      password: 'Password@123',
      phone: '9876543208',
      state: 'Karnataka',
      city: 'Bengaluru Urban',
      collegeSelectionType: 'custom_pending',
      customCollegeName: 'Should Never Notify Institute',
    },
  });
  assert.equal(failedRes.status, 409);
  assert.equal(await CollegeSubmission.countDocuments(), beforeSubCount);
  const phantomNotif = await Notification.findOne({
    'metadata.collegeName': 'Should Never Notify Institute',
  });
  assert.equal(phantomNotif, null);

  // Valid custom submission creates notification immediately for admin
  const sNotif = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Sneha Kulkarni',
      email: 'sneha.notifcol@eventify.com',
      password: 'Password@123',
      phone: '9876543209',
      state: 'Karnataka',
      city: 'Bengaluru Urban',
      collegeSelectionType: 'custom_pending',
      customCollegeName: 'Horizon Robotics Academy Bengaluru',
    },
  });
  assert.equal(sNotif.status, 201);
  const subId = sNotif.json.data.user.collegeSubmissionId;
  assert.ok(subId);

  // Admin notification feed receives the alert with all required details
  const adminNotifRes = await apiRequest(
    '/notifications?category=college_submission',
    { token: adminToken }
  );
  assert.equal(adminNotifRes.status, 200);
  const matching = adminNotifRes.json.data.notifications.filter(
    (n) => String(n.relatedSubmissionId) === subId
  );
  assert.equal(matching.length, 1);

  const notif = matching[0];
  assert.equal(notif.type, 'COLLEGE_SUBMISSION');
  assert.equal(notif.category, 'college_submission');
  assert.equal(notif.title, 'New College Submitted');
  assert.equal(notif.actionLabel, 'Review College');
  assert.equal(
    notif.actionUrl,
    `/admin/colleges?tab=pending&submissionId=${subId}`
  );
  assert.match(notif.message, /Horizon Robotics Academy Bengaluru/);
  assert.match(notif.message, /Bengaluru Urban/);
  assert.match(notif.message, /Karnataka/);
  assert.match(notif.message, /Sneha Kulkarni/);
  assert.ok(notif.message.includes(subId));
  assert.equal(notif.metadata.collegeName, 'Horizon Robotics Academy Bengaluru');
  assert.equal(notif.metadata.state, 'Karnataka');
  assert.equal(notif.metadata.city, 'Bengaluru Urban');
  assert.equal(notif.metadata.studentEmail, 'sneha.notifcol@eventify.com');
  assert.equal(notif.metadata.submissionId, subId);

  // Student does NOT receive admin college submission notifications
  const studentNotifRes = await apiRequest(
    '/notifications?category=college_submission',
    { token: sNotif.json.data.token }
  );
  assert.equal(studentNotifRes.status, 200);
  assert.equal(studentNotifRes.json.data.notifications.length, 0);

  // Retrying dispatch or second student picking same pending submission never creates duplicate notifications
  const subDoc = await CollegeSubmission.findById(subId);
  await notifyAdminsOfNewCollegeSubmission({
    submission: subDoc,
    studentUser: { name: 'Sneha Kulkarni', email: 'sneha.notifcol@eventify.com' },
  });
  const countAfterRetry = await Notification.countDocuments({
    relatedSubmissionId: subId,
    type: 'COLLEGE_SUBMISSION',
  });
  assert.equal(countAfterRetry, 1);

  // Student updating profile with a brand-new custom college notifies admins too
  const profCustomRes = await apiRequest('/auth/profile', {
    method: 'PATCH',
    token: sNotif.json.data.token,
    body: {
      state: 'Karnataka',
      city: 'Bengaluru Urban',
      collegeSelectionType: 'custom_pending',
      customCollegeName: 'Vanguard Quantum College Bengaluru',
    },
  });
  assert.equal(profCustomRes.status, 200);
  const newSubId = profCustomRes.json.data.user.collegeSubmissionId;
  assert.notEqual(newSubId, subId);

  const profNotifCount = await Notification.countDocuments({
    relatedSubmissionId: newSubId,
    type: 'COLLEGE_SUBMISSION',
  });
  assert.equal(profNotifCount, 1);
});
