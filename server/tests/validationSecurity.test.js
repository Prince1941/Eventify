import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/eventify_test_validation_sec';
process.env.JWT_SECRET = 'eventify_validation_sec_test_secret_2026';
process.env.SEED_DEMO_DATA = 'false';
process.env.EMAIL_ENABLED = 'false';
process.env.LLM_ENABLED = 'false';

const { default: createApp } = await import('../src/app.js');
const { connectDatabase } = await import('../src/config/db.js');
const { seedDatabaseIfEmpty } = await import('../src/utils/seed.js');
const { Event } = await import('../src/models/Event.js');
const { AuditLog } = await import('../src/models/AuditLog.js');
const { User } = await import('../src/models/User.js');
const {
  validatePhoneNumber: validateFrontendPhone,
  evaluatePasswordStrength: evaluateFrontendPassword,
} = await import('../../src/utils/validation.js');
const {
  isValidIndianPhone,
  evaluatePasswordStrength: evaluateBackendPassword,
} = await import('../src/utils/validators.js');

let server;
let baseUrl;
let openEventId;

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

  const ev = await Event.create({
    title: 'Validation Security Hackathon 2026',
    description: 'Testing strict Indian phone and password rules end-to-end.',
    category: 'Technical',
    date: '2027-03-20',
    time: '10:00',
    venue: 'Main Auditorium',
    organizer: 'CS Department',
    capacity: 20,
    registrationType: 'both',
    minTeamSize: 2,
    maxTeamSize: 4,
    status: 'Open',
  });
  openEventId = ev._id.toString();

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

test('Frontend & backend Indian phone validation match exactly across all cases', () => {
  for (const validPhone of ['9876543210', '6123456789', '7000000001', '8999999999']) {
    assert.equal(isValidIndianPhone(validPhone), true);
    const fe = validateFrontendPhone(validPhone, { required: true });
    assert.equal(fe.isValid, true);
    assert.equal(fe.message, 'Valid phone number.');
  }

  const invalidPhones = [
    '987654321',     // 9-digit
    '98765432101',   // 11-digit
    '1234567890',    // starts with 1
    '5876543210',    // starts with 5
    '98765abc10',    // letters
    '98765 43210',   // space
    '+919876543210', // special character + prefix
    '98765-43210',   // special character -
    '',              // empty
  ];

  for (const badPhone of invalidPhones) {
    assert.equal(isValidIndianPhone(badPhone), false);
    const fe = validateFrontendPhone(badPhone, { required: true });
    assert.equal(fe.isValid, false);
    assert.equal(fe.error, 'Enter a valid 10-digit Indian mobile number.');
  }
});

test('Frontend & backend password strength rules verify Weak, Medium, Strong levels', () => {
  const cases = [
    { pwd: 'hello123', valid: false },
    { pwd: 'HELLO123@', valid: false },
    { pwd: 'Hello123', valid: false },
    { pwd: 'Hello@1', valid: false },
    { pwd: 'Hello@123', valid: true },
  ];

  for (const item of cases) {
    const fe = evaluateFrontendPassword(item.pwd);
    const be = evaluateBackendPassword(item.pwd);
    assert.equal(fe.isValid, item.valid, `Frontend check failed for ${item.pwd}`);
    assert.equal(be.isValid, item.valid, `Backend check failed for ${item.pwd}`);
    assert.equal(fe.level, be.level);
  }

  assert.equal(evaluateFrontendPassword('abc').level, 'Weak');
  assert.equal(evaluateFrontendPassword('hello123').level, 'Medium');
  assert.equal(evaluateFrontendPassword('Hello@123').level, 'Strong');
});

test('Backend API enforces phone and password validation on signup, profile edit, and event registration', async () => {
  // Reject invalid passwords on signup
  for (const weakPassword of ['hello123', 'HELLO123@', 'Hello123', 'Hello@1']) {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: 'Bad Password Student',
        email: `weak_${Date.now()}_${Math.random()}@eventify.com`,
        password: weakPassword,
        phone: '9876543210',
      },
    });
    assert.equal(res.status, 400, `Expected 400 for password ${weakPassword}`);
    assert.equal(res.json.success, false);
  }

  // Reject invalid phones on signup
  for (const badPhone of [
    '987654321',
    '98765432101',
    '1234567890',
    '5876543210',
    '98765abc10',
    '98765 43210',
    '',
  ]) {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: 'Bad Phone Student',
        email: `badphone_${Date.now()}_${Math.random()}@eventify.com`,
        password: 'Hello@123',
        phone: badPhone,
      },
    });
    assert.equal(res.status, 400, `Expected 400 for phone "${badPhone}"`);
    assert.equal(res.json.errors?.phone, 'Enter a valid 10-digit Indian mobile number.');
  }

  // Valid signup succeeds and never returns passwordHash
  const validSignup = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Valid Student',
      email: 'valid.student@eventify.com',
      password: 'Hello@123',
      phone: '9876543210',
      usn: '1TD24CS901',
      department: 'Computer Science and Engineering',
      year: '2nd Year',
      college: 'Eventify Institute',
    },
  });
  assert.equal(validSignup.status, 201);
  assert.equal(validSignup.json.data.user.passwordHash, undefined);
  const studentToken = validSignup.json.data.token;

  // Profile edit rejects invalid phones and accepts valid 10-digit Indian numbers
  for (const badPhone of ['987654321', '98765432101', '2234567890', '98765abc10', '']) {
    const profErr = await apiRequest('/auth/profile', {
      method: 'PATCH',
      token: studentToken,
      body: { phone: badPhone },
    });
    assert.equal(profErr.status, 400);
    assert.equal(profErr.json.errors?.phone, 'Enter a valid 10-digit Indian mobile number.');
  }

  const profOk = await apiRequest('/auth/profile', {
    method: 'PATCH',
    token: studentToken,
    body: { phone: '7890123456' },
  });
  assert.equal(profOk.status, 200);
  assert.equal(profOk.json.data.user.phone, '7890123456');

  // Event registration rejects invalid phone numbers (individual & team member)
  const badIndReg = await apiRequest(`/registrations/event/${openEventId}`, {
    method: 'POST',
    token: studentToken,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Valid Student',
        email: 'valid.student@eventify.com',
        phone: '987654321',
        usn: '1TD24CS901',
        department: 'Computer Science and Engineering',
        academicYear: '2nd Year',
        college: 'Eventify Institute',
      },
    },
  });
  assert.equal(badIndReg.status, 400);

  const goodIndReg = await apiRequest(`/registrations/event/${openEventId}`, {
    method: 'POST',
    token: studentToken,
    body: {
      registrationType: 'individual',
      participant: {
        name: 'Valid Student',
        email: 'valid.student@eventify.com',
        phone: '9876543210',
        usn: '1TD24CS901',
        department: 'Computer Science and Engineering',
        academicYear: '2nd Year',
        college: 'Eventify Institute',
      },
    },
  });
  assert.equal(goodIndReg.status, 201);
});

test('Existing login works for legacy accounts, and change/forgot/reset password enforce strong passwords securely', async () => {
  // Existing demo accounts with older passwords still log in cleanly
  const legacyLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'student@eventify.com', password: 'student123' },
  });
  assert.equal(legacyLogin.status, 200);
  assert.ok(legacyLogin.json.data.token);

  const studentRes = await apiRequest('/auth/register', {
    method: 'POST',
    body: {
      name: 'Password Flow User',
      email: 'pwd.flow@eventify.com',
      password: 'Hello@123',
      phone: '8765432109',
    },
  });
  assert.equal(studentRes.status, 201);
  const token = studentRes.json.data.token;

  // Wrong current password rejected
  const wrongCurrent = await apiRequest('/auth/change-password', {
    method: 'POST',
    token,
    body: { currentPassword: 'WrongPassword@1', newPassword: 'Better@123' },
  });
  assert.equal(wrongCurrent.status, 401);

  // Weak new password rejected on change-password
  const weakChange = await apiRequest('/auth/change-password', {
    method: 'POST',
    token,
    body: { currentPassword: 'Hello@123', newPassword: 'hello123' },
  });
  assert.equal(weakChange.status, 400);

  // Valid password change updates hash and allows login with new password
  const okChange = await apiRequest('/auth/change-password', {
    method: 'POST',
    token,
    body: { currentPassword: 'Hello@123', newPassword: 'NewPass@456' },
  });
  assert.equal(okChange.status, 200);

  const oldLoginFail = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'pwd.flow@eventify.com', password: 'Hello@123' },
  });
  assert.equal(oldLoginFail.status, 401);

  const newLoginOk = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'pwd.flow@eventify.com', password: 'NewPass@456' },
  });
  assert.equal(newLoginOk.status, 200);

  // Forgot & Reset password flow
  const forgotRes = await apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: { email: 'pwd.flow@eventify.com' },
  });
  assert.equal(forgotRes.status, 200);
  const resetToken = forgotRes.json.data.resetTokenPreview;
  assert.ok(resetToken);

  // Weak password rejected on reset-password
  const weakReset = await apiRequest('/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, newPassword: 'HELLO123@' },
  });
  assert.equal(weakReset.status, 400);

  // Invalid token rejected
  const badTokenReset = await apiRequest('/auth/reset-password', {
    method: 'POST',
    body: { token: 'invalid-reset-token', newPassword: 'Reset@789' },
  });
  assert.equal(badTokenReset.status, 400);

  // Valid reset succeeds and clears token (single-use)
  const validReset = await apiRequest('/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, newPassword: 'Reset@789' },
  });
  assert.equal(validReset.status, 200);

  const reuseToken = await apiRequest('/auth/reset-password', {
    method: 'POST',
    body: { token: resetToken, newPassword: 'Reset@789' },
  });
  assert.equal(reuseToken.status, 400);

  const resetLoginOk = await apiRequest('/auth/login', {
    method: 'POST',
    body: { email: 'pwd.flow@eventify.com', password: 'Reset@789' },
  });
  assert.equal(resetLoginOk.status, 200);

  // Verify no plain password or token leaked into MongoDB User JSON or AuditLog
  const userDoc = await User.findOne({ email: 'pwd.flow@eventify.com' });
  const serialized = JSON.stringify(userDoc.toJSON());
  assert.equal(serialized.includes('Reset@789'), false);
  assert.equal(serialized.includes('passwordHash'), false);
  assert.equal(serialized.includes('passwordResetTokenHash'), false);

  const logs = await AuditLog.find({ targetId: userDoc._id.toString() }).lean();
  const logsDump = JSON.stringify(logs);
  assert.equal(logsDump.includes('Reset@789'), false);
  assert.equal(logsDump.includes(resetToken), false);
});
