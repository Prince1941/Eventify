import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getEnv } from '../config/env.js';
import { ApiError } from '../middleware/errorMiddleware.js';
import { User } from '../models/User.js';
import {
  INVALID_PHONE_MESSAGE,
  isValidIndianPhone,
  validateChangePasswordInput,
  validateLoginInput,
  validateRegisterInput,
  validateResetPasswordInput,
} from '../utils/validators.js';
import { recordAuditLog } from './auditLogService.js';
import {
  notifyAdminsOfNewCollegeSubmission,
  resolveOrCreateStudentCollegeSelection,
  rollbackOrphanCollegeSubmission,
} from './collegeService.js';
import { sendPasswordResetEmail } from './emailService.js';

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

  const userId = new mongoose.Types.ObjectId();
  const hasStructuredCollegeInput = Boolean(
    body.state ||
      body.city ||
      body.collegeId ||
      body.collegeSubmissionId ||
      body.customCollegeName ||
      body.collegeSelectionType === 'verified_directory' ||
      body.collegeSelectionType === 'custom_pending'
  );

  let collegeFields = {
    state: '',
    city: '',
    collegeId: null,
    collegeName: String(body.college || '').trim(),
    college: String(body.college || '').trim(),
    collegeSubmissionId: null,
    collegeSelectionType: body.college ? 'legacy' : '',
    collegeVerificationStatus: '',
    collegeRejectionReason: '',
  };

  let createdNewSubmission = false;
  let submissionDoc = null;

  if (hasStructuredCollegeInput) {
    const resolved = await resolveOrCreateStudentCollegeSelection({
      userId,
      state: body.state,
      city: body.city,
      collegeSelectionType: body.collegeSelectionType,
      collegeId: body.collegeId,
      collegeSubmissionId: body.collegeSubmissionId,
      customCollegeName: body.customCollegeName,
    });
    collegeFields = resolved.collegeFields;
    createdNewSubmission = resolved.createdNewSubmission;
    submissionDoc = resolved.submissionDoc;
  }

  const passwordHash = await bcrypt.hash(String(body.password), 10);

  // Security rule: public signup ALWAYS assigns role = 'student'
  let user;
  try {
    user = await User.create({
      _id: userId,
      name: String(body.name).trim(),
      email,
      passwordHash,
      role: 'student',
      department: String(body.department || '').trim(),
      year: String(body.year || '').trim(),
      phone: String(body.phone),
      usn: String(body.usn || '').trim().toUpperCase(),
      ...collegeFields,
    });
  } catch (err) {
    if (createdNewSubmission && submissionDoc?._id) {
      await rollbackOrphanCollegeSubmission(submissionDoc._id);
    }
    throw err;
  }

  if (createdNewSubmission && submissionDoc) {
    await notifyAdminsOfNewCollegeSubmission({
      submission: submissionDoc,
      studentUser: user,
    });
  }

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
    const rawPhone = body.phone === null ? '' : String(body.phone);
    if (!isValidIndianPhone(rawPhone)) {
      throw new ApiError(400, INVALID_PHONE_MESSAGE, {
        phone: INVALID_PHONE_MESSAGE,
      });
    }
    user.phone = rawPhone;
  }
  if (body.usn !== undefined) {
    user.usn = String(body.usn || '').trim().toUpperCase();
  }
  let createdNewSubmission = false;
  let submissionDoc = null;

  if (
    body.state !== undefined ||
    body.city !== undefined ||
    body.collegeId !== undefined ||
    body.collegeSubmissionId !== undefined ||
    body.customCollegeName !== undefined ||
    body.collegeSelectionType === 'verified_directory' ||
    body.collegeSelectionType === 'custom_pending'
  ) {
    const resolved = await resolveOrCreateStudentCollegeSelection({
      userId: user._id,
      state: body.state ?? user.state,
      city: body.city ?? user.city,
      collegeSelectionType: body.collegeSelectionType,
      collegeId: body.collegeId,
      collegeSubmissionId: body.collegeSubmissionId,
      customCollegeName: body.customCollegeName,
    });
    Object.assign(user, resolved.collegeFields);
    createdNewSubmission = resolved.createdNewSubmission;
    submissionDoc = resolved.submissionDoc;
  } else if (body.college !== undefined) {
    user.college = String(body.college || '').trim();
  }
  if (body.interests !== undefined) {
    user.interests = normalizeTagList(body.interests, 15);
  }
  if (body.skills !== undefined) {
    user.skills = normalizeTagList(body.skills, 15);
  }

  await user.save();

  if (createdNewSubmission && submissionDoc) {
    await notifyAdminsOfNewCollegeSubmission({
      submission: submissionDoc,
      studentUser: user,
    });
  }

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

export async function changeUserPassword(userId, body = {}) {
  validateChangePasswordInput(body);

  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const isCurrentValid = await bcrypt.compare(
    String(body.currentPassword),
    user.passwordHash
  );
  if (!isCurrentValid) {
    await recordAuditLog({
      actor: user,
      actionType: 'SECURITY_PASSWORD_CHANGE_FAILED',
      targetType: 'user',
      targetId: user._id.toString(),
      outcome: 'failure',
      reason: 'Incorrect current password provided',
    });
    throw new ApiError(401, 'Current password is incorrect.', {
      currentPassword: 'Current password is incorrect.',
    });
  }

  user.passwordHash = await bcrypt.hash(String(body.newPassword), 10);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();

  await recordAuditLog({
    actor: user,
    actionType: 'USER_PASSWORD_CHANGED',
    targetType: 'user',
    targetId: user._id.toString(),
    outcome: 'success',
    reason: 'Authenticated user updated password',
  });

  return { updated: true };
}

export async function requestPasswordReset(body = {}) {
  const email = String(body.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'Please enter a valid email address.');
  }

  const user = await User.findOne({ email });
  const env = getEnv();

  if (!user) {
    return {
      emailSent: false,
      message:
        'If an account exists for that email, a password reset token has been generated.',
    };
  }

  const rawToken = crypto.randomBytes(16).toString('hex');
  const tokenHash = crypto
    .createHash('sha256')
    .update(rawToken)
    .digest('hex');

  user.passwordResetTokenHash = tokenHash;
  user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  const emailRes = await sendPasswordResetEmail(user, rawToken);

  await recordAuditLog({
    actor: user,
    actionType: 'USER_PASSWORD_RESET_REQUESTED',
    targetType: 'user',
    targetId: user._id.toString(),
    outcome: 'success',
    reason: 'Issued password reset verification token',
  });

  return {
    emailSent: Boolean(emailRes?.delivered),
    message:
      'If an account exists for that email, a password reset token has been generated.',
    ...(env.isProduction || env.emailEnabled
      ? {}
      : { resetTokenPreview: rawToken }),
  };
}

export async function resetUserPassword(body = {}) {
  validateResetPasswordInput(body);

  const rawToken = String(body.token || '').trim();
  const tokenHash = crypto
    .createHash('sha256')
    .update(rawToken)
    .digest('hex');

  const query = {
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  };
  if (body.email) {
    query.email = String(body.email).trim().toLowerCase();
  }

  const user = await User.findOne(query).select(
    '+passwordHash +passwordResetTokenHash +passwordResetExpiresAt'
  );
  if (!user) {
    throw new ApiError(400, 'Invalid or expired password reset token.');
  }

  user.passwordHash = await bcrypt.hash(String(body.newPassword), 10);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  await user.save();

  await recordAuditLog({
    actor: user,
    actionType: 'USER_PASSWORD_RESET',
    targetType: 'user',
    targetId: user._id.toString(),
    outcome: 'success',
    reason: 'Completed password reset with verification token',
  });

  return { reset: true };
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
