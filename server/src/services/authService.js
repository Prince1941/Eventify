import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { ApiError } from '../middleware/errorMiddleware.js';
import { User } from '../models/User.js';
import { validateLoginInput, validateRegisterInput } from '../utils/validators.js';
import { recordAuditLog } from './auditLogService.js';

function signToken(user) {
  const { jwtSecret, jwtExpiresIn } = getEnv();
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    jwtSecret,
    { expiresIn: jwtExpiresIn }
  );
}

export async function registerUser(body) {
  validateRegisterInput(body);

  const email = String(body.email).trim().toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(String(body.password), 10);

  // Security rule: public signup ALWAYS assigns role = 'student'
  const user = await User.create({
    name: String(body.name).trim(),
    email,
    passwordHash,
    role: 'student',
    department: String(body.department || '').trim(),
    year: String(body.year || '').trim(),
    phone: String(body.phone || '').trim(),
    usn: String(body.usn || '').trim().toUpperCase(),
    college: String(body.college || '').trim(),
  });

  const token = signToken(user);
  await recordAuditLog({
    actor: user,
    actionType: 'USER_REGISTERED',
    targetType: 'user',
    targetId: user._id.toString(),
    outcome: 'success',
    after: { name: user.name, email: user.email, role: user.role, department: user.department },
  });
  return { user, token };
}

export async function loginUser(body) {
  validateLoginInput(body);

  const email = String(body.email).trim().toLowerCase();
  const password = String(body.password);

  const { isProduction } = getEnv();
  const isDefaultDemoLogin =
    (email === 'student@eventify.com' && password === 'student123') ||
    (email === 'admin@eventify.com' && password === 'admin123');
  if (isProduction && isDefaultDemoLogin) {
    await recordAuditLog({
      actorRole: 'anonymous',
      actorEmail: email,
      actionType: 'SECURITY_LOGIN_FAILED',
      targetType: 'security',
      targetId: email,
      outcome: 'denied',
      reason: 'Blocked default demo credentials in production environment',
    });
    throw new ApiError(
      403,
      'Demo accounts are disabled in production. Please sign in with institutional credentials.'
    );
  }

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    await recordAuditLog({
      actorRole: 'anonymous',
      actorEmail: email,
      actionType: 'SECURITY_LOGIN_FAILED',
      targetType: 'security',
      targetId: email,
      outcome: 'failure',
      reason: 'Unknown account email login attempt',
    });
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    await recordAuditLog({
      actor: user,
      actionType: 'SECURITY_LOGIN_FAILED',
      targetType: 'security',
      targetId: user._id.toString(),
      outcome: 'failure',
      reason: 'Invalid password login attempt',
    });
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signToken(user);
  const safeUser = await User.findById(user._id);
  return { user: safeUser, token };
}

function normalizeTagList(input, maxItems = 15) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(',')
      : [];
  const seen = new Set();
  const result = [];
  for (const item of arr) {
    const clean = String(item || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean.slice(0, 50));
    if (result.length >= maxItems) break;
  }
  return result;
}

export async function updateUserProfile(userId, body = {}) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  // Never allow client to change role or privileges
  if (body.name !== undefined && String(body.name).trim().length >= 2) {
    user.name = String(body.name).trim();
  }
  if (body.department !== undefined) {
    user.department = String(body.department || '').trim();
  }
  if (body.year !== undefined) {
    user.year = String(body.year || '').trim();
  }
  if (body.phone !== undefined) {
    user.phone = String(body.phone || '').trim();
  }
  if (body.usn !== undefined) {
    user.usn = String(body.usn || '').trim().toUpperCase();
  }
  if (body.college !== undefined) {
    user.college = String(body.college || '').trim();
  }
  if (body.interests !== undefined) {
    user.interests = normalizeTagList(body.interests, 15);
  }
  if (body.skills !== undefined) {
    user.skills = normalizeTagList(body.skills, 15);
  }

  await user.save();
  await recordAuditLog({
    actor: user,
    actionType: 'USER_PROFILE_UPDATED',
    targetType: 'user',
    targetId: user._id.toString(),
    outcome: 'success',
    after: { name: user.name, department: user.department, year: user.year },
  });
  return user;
}

export async function updateUserPermissionsAdmin(targetUserId, body = {}, adminUser) {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new ApiError(404, 'Target user not found.');
  }
  const before = {
    role: user.role,
    managedEventIds: (user.managedEventIds || []).map((id) => id.toString()),
  };
  if (body.role !== undefined) {
    if (!['student', 'organizer', 'admin'].includes(body.role)) {
      throw new ApiError(400, 'Invalid role value.');
    }
    user.role = body.role;
  }
  if (Array.isArray(body.managedEventIds)) {
    user.managedEventIds = body.managedEventIds;
  }
  await user.save();
  await recordAuditLog({
    actor: adminUser,
    actionType: 'ADMIN_PERMISSION_CHANGED',
    targetType: 'user',
    targetId: user._id.toString(),
    outcome: 'success',
    reason: String(body.reason || 'Admin permission update').trim(),
    before,
    after: {
      role: user.role,
      managedEventIds: (user.managedEventIds || []).map((id) => id.toString()),
    },
  });
  return user;
}
