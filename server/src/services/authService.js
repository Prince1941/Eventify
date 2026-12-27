import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getEnv } from '../config/env.js';
import { ApiError } from '../middleware/errorMiddleware.js';
import { User } from '../models/User.js';
import { validateLoginInput, validateRegisterInput } from '../utils/validators.js';
import {
  notifyAdminsOfNewCollegeSubmission,
  resolveOrCreateStudentCollegeSelection,
  rollbackOrphanCollegeSubmission,
} from './collegeService.js';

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
      phone: String(body.phone || '').trim(),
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
  return { user, token };
}

export async function loginUser(body) {
  validateLoginInput(body);

  const email = String(body.email).trim().toLowerCase();
  const password = String(body.password);

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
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

  return user;
}
