import mongoose from 'mongoose';
import {
  INDIAN_STATES_AND_UTS,
  resolveCanonicalIndianState,
} from '../data/indianStatesAndUTs.js';
import { ApiError } from '../middleware/errorMiddleware.js';
import { College } from '../models/College.js';
import { CollegeAuditLog } from '../models/CollegeAuditLog.js';
import { CollegeSubmission } from '../models/CollegeSubmission.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import {
  generateUniqueCollegeCode,
  normalizeCollegeLocation,
  normalizeCollegeText,
} from '../utils/collegeNormalization.js';
import { notifyAllAdmins } from './notificationService.js';

function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listStatesWithStats() {
  const counts = await College.aggregate([
    { $match: { isActive: true, verificationStatus: 'verified' } },
    { $group: { _id: '$state', collegeCount: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [c._id, c.collegeCount]));

  return INDIAN_STATES_AND_UTS.map((s) => ({
    name: s.name,
    type: s.type,
    collegeCount: countMap.get(s.name) || 0,
  }));
}

export async function listCitiesByState(stateParam = '', queryText = '') {
  const canonicalState = resolveCanonicalIndianState(stateParam);
  if (!canonicalState) {
    throw new ApiError(400, 'Please select a valid Indian State or Union Territory.');
  }

  const normalizedState = normalizeCollegeText(canonicalState);
  const rawCities = await College.distinct('city', {
    isActive: true,
    verificationStatus: 'verified',
    normalizedState,
  });

  const sorted = rawCities
    .filter((c) => typeof c === 'string' && c.trim().length > 0)
    .sort((a, b) => a.localeCompare(b));

  const q = normalizeCollegeText(queryText);
  if (!q) return sorted;

  return sorted.filter((city) => normalizeCollegeText(city).includes(q));
}

export async function searchApprovedColleges({
  state = '',
  city = '',
  q = '',
  limit = 20,
} = {}) {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const rawQuery = String(q || '').trim();
  const normalizedQuery = normalizeCollegeText(rawQuery);

  if (rawQuery.length < 2) {
    return [];
  }

  const filter = {
    isActive: true,
    verificationStatus: 'verified',
  };

  if (state) {
    const canonicalState = resolveCanonicalIndianState(state);
    if (!canonicalState) {
      throw new ApiError(400, 'Invalid Indian State or Union Territory filter.');
    }
    filter.normalizedState = normalizeCollegeText(canonicalState);
  }

  if (city) {
    filter.normalizedCity = normalizeCollegeText(city);
  }

  const escapedNorm = escapeRegex(normalizedQuery);
  const escapedRaw = escapeRegex(rawQuery);
  const queryTokens = normalizedQuery.split(' ').filter(Boolean);
  filter.$or = [
    { normalizedName: { $regex: escapedNorm, $options: 'i' } },
    ...(queryTokens.length > 1
      ? [
          {
            $and: queryTokens.map((tok) => ({
              normalizedName: { $regex: escapeRegex(tok), $options: 'i' },
            })),
          },
        ]
      : []),
    { name: { $regex: escapedRaw, $options: 'i' } },
    { aisheCode: { $regex: escapedRaw, $options: 'i' } },
    { collegeCode: { $regex: escapedRaw, $options: 'i' } },
  ];

  const rows = await College.find(filter)
    .select('_id collegeCode aisheCode name state city category institutionType')
    .sort({ name: 1 })
    .limit(safeLimit)
    .lean();

  return rows.map((c) => ({
    id: c._id.toString(),
    collegeCode: c.collegeCode,
    aisheCode: c.aisheCode || '',
    name: c.name,
    state: c.state,
    city: c.city,
    category: c.category,
    institutionType: c.institutionType || '',
  }));
}

export async function findSimilarCollegesInCity({
  state = '',
  city = '',
  name = '',
}) {
  const loc = normalizeCollegeLocation(state, city);
  const normalizedInput = normalizeCollegeText(name);
  if (!loc.state || !loc.city || normalizedInput.length < 2) {
    return { approvedMatches: [], pendingMatches: [] };
  }

  const stopWords = new Set([
    'college',
    'institute',
    'university',
    'of',
    'and',
    'the',
    'for',
    'in',
    'at',
    'school',
    'academy',
    'engineering',
    'technology',
    'science',
    'arts',
    'commerce',
  ]);
  const tokens = normalizedInput
    .split(' ')
    .filter((t) => t.length >= 2 && !stopWords.has(t));
  const searchTokens =
    tokens.length > 0 ? tokens.slice(0, 4) : [normalizedInput];
  const tokenRegex = new RegExp(
    searchTokens.map((t) => escapeRegex(t)).join('|'),
    'i'
  );

  const [approvedDocs, pendingDocs] = await Promise.all([
    College.find({
      isActive: true,
      verificationStatus: 'verified',
      normalizedState: loc.normalizedState,
      normalizedCity: loc.normalizedCity,
      normalizedName: { $regex: tokenRegex },
    })
      .select('_id collegeCode name state city category')
      .limit(8)
      .lean(),
    CollegeSubmission.find({
      status: 'pending',
      normalizedState: loc.normalizedState,
      normalizedCity: loc.normalizedCity,
      normalizedName: { $regex: tokenRegex },
    })
      .select('_id submittedName state city status submitterIds createdAt')
      .limit(5)
      .lean(),
  ]);

  return {
    approvedMatches: approvedDocs.map((c) => ({
      id: c._id.toString(),
      collegeCode: c.collegeCode,
      name: c.name,
      state: c.state,
      city: c.city,
      type: 'verified',
    })),
    pendingMatches: pendingDocs.map((s) => ({
      id: s._id.toString(),
      name: s.submittedName,
      state: s.state,
      city: s.city,
      status: s.status,
      studentCount: Array.isArray(s.submitterIds) ? s.submitterIds.length : 1,
      type: 'pending',
    })),
  };
}

export async function resolveOrCreateStudentCollegeSelection({
  userId = null,
  state = '',
  city = '',
  collegeSelectionType = '',
  collegeId = null,
  collegeSubmissionId = null,
  customCollegeName = '',
}) {
  const loc = normalizeCollegeLocation(state, city);
  if (!loc.state) {
    throw new ApiError(400, 'Please select a valid Indian State or Union Territory.', {
      state: 'Valid State / UT is required.',
    });
  }
  if (!loc.city) {
    throw new ApiError(400, 'Please select or enter a valid city/district.', {
      city: 'City is required.',
    });
  }

  // Case 1: Verified college directory selection
  if (collegeId && collegeSelectionType !== 'custom_pending') {
    if (!mongoose.Types.ObjectId.isValid(String(collegeId))) {
      throw new ApiError(400, 'Invalid verified college identifier.', {
        collegeId: 'Invalid college ID.',
      });
    }

    const college = await College.findById(collegeId);
    if (!college || !college.isActive || college.verificationStatus !== 'verified') {
      throw new ApiError(400, 'Selected college is not active in the verified directory.');
    }

    if (
      college.normalizedState !== loc.normalizedState ||
      college.normalizedCity !== loc.normalizedCity
    ) {
      throw new ApiError(
        400,
        'Selected college does not belong to the chosen state and city.',
        {
          collegeId: 'Selected college must match the chosen state and city.',
        }
      );
    }

    return {
      collegeFields: {
        state: college.state,
        city: college.city,
        collegeId: college._id,
        collegeName: college.name,
        college: college.name,
        collegeSubmissionId: null,
        collegeSelectionType: 'verified_directory',
        collegeVerificationStatus: 'verified',
        collegeRejectionReason: '',
      },
      createdNewSubmission: false,
      submissionDoc: null,
    };
  }

  // Case 2: Linking to an existing pending submission in same city & state
  if (collegeSubmissionId) {
    if (!mongoose.Types.ObjectId.isValid(String(collegeSubmissionId))) {
      throw new ApiError(400, 'Invalid college submission identifier.');
    }
    const existingSub = await CollegeSubmission.findById(collegeSubmissionId);
    if (!existingSub || existingSub.status !== 'pending') {
      throw new ApiError(400, 'Selected pending submission is no longer awaiting review.');
    }
    if (
      existingSub.normalizedState !== loc.normalizedState ||
      existingSub.normalizedCity !== loc.normalizedCity
    ) {
      throw new ApiError(
        400,
        'Pending college submission does not match the chosen state and city.'
      );
    }

    if (userId) {
      await CollegeSubmission.findByIdAndUpdate(existingSub._id, {
        $addToSet: { submitterIds: userId },
      });
    }

    return {
      collegeFields: {
        state: existingSub.state,
        city: existingSub.city,
        collegeId: null,
        collegeName: existingSub.submittedName,
        college: existingSub.submittedName,
        collegeSubmissionId: existingSub._id,
        collegeSelectionType: 'custom_pending',
        collegeVerificationStatus: 'pending',
        collegeRejectionReason: '',
      },
      createdNewSubmission: false,
      submissionDoc: existingSub,
    };
  }

  // Case 3: Custom college submission
  const cleanCustomName = String(customCollegeName || '')
    .replace(/\s+/g, ' ')
    .trim();
  const normalizedCustomName = normalizeCollegeText(cleanCustomName);

  if (cleanCustomName.length < 3 || !normalizedCustomName) {
    throw new ApiError(
      400,
      'Please enter a valid college name (at least 3 characters).',
      { customCollegeName: 'College name must be at least 3 characters.' }
    );
  }

  // Check if already exists as an active verified college in same city & state
  const existingVerified = await College.findOne({
    normalizedName: normalizedCustomName,
    normalizedState: loc.normalizedState,
    normalizedCity: loc.normalizedCity,
    isActive: true,
    verificationStatus: 'verified',
  });

  if (existingVerified) {
    return {
      collegeFields: {
        state: existingVerified.state,
        city: existingVerified.city,
        collegeId: existingVerified._id,
        collegeName: existingVerified.name,
        college: existingVerified.name,
        collegeSubmissionId: null,
        collegeSelectionType: 'verified_directory',
        collegeVerificationStatus: 'verified',
        collegeRejectionReason: '',
      },
      createdNewSubmission: false,
      submissionDoc: null,
    };
  }

  // Deduplicate identical pending custom submissions in the same city & state
  let submission = await CollegeSubmission.findOne({
    normalizedName: normalizedCustomName,
    normalizedState: loc.normalizedState,
    normalizedCity: loc.normalizedCity,
    status: 'pending',
  });
  let createdNewSubmission = false;

  if (submission) {
    if (userId) {
      await CollegeSubmission.findByIdAndUpdate(submission._id, {
        $addToSet: { submitterIds: userId },
      });
    }
  } else {
    createdNewSubmission = true;
    submission = await CollegeSubmission.create({
      submittedName: cleanCustomName,
      normalizedName: normalizedCustomName,
      state: loc.state,
      normalizedState: loc.normalizedState,
      city: loc.city,
      normalizedCity: loc.normalizedCity,
      submittedBy: userId || null,
      submitterIds: userId ? [userId] : [],
      status: 'pending',
      auditTrail: [
        {
          action: 'SUBMISSION_CREATED',
          actorId: userId || null,
          actorName: 'Student Signup',
          note: `Submitted custom college "${cleanCustomName}" (${loc.city}, ${loc.state})`,
        },
      ],
    });

    await CollegeAuditLog.create({
      action: 'SUBMISSION_CREATED',
      actorId: userId || null,
      actorRole: 'student',
      submissionId: submission._id,
      details: {
        submittedName: submission.submittedName,
        state: submission.state,
        city: submission.city,
      },
    });
  }

  return {
    collegeFields: {
      state: submission.state,
      city: submission.city,
      collegeId: null,
      collegeName: submission.submittedName,
      college: submission.submittedName,
      collegeSubmissionId: submission._id,
      collegeSelectionType: 'custom_pending',
      collegeVerificationStatus: 'pending',
      collegeRejectionReason: '',
    },
    createdNewSubmission,
    submissionDoc: submission,
  };
}

export async function rollbackOrphanCollegeSubmission(submissionId) {
  if (!submissionId) return;
  try {
    await CollegeSubmission.deleteOne({ _id: submissionId });
    await CollegeAuditLog.deleteMany({ submissionId });
  } catch (err) {
    console.error('[collegeSubmission] Failed to roll back orphan submission:', err?.message || err);
  }
}

export async function notifyAdminsOfNewCollegeSubmission({
  submission,
  studentUser = null,
}) {
  if (!submission?._id) return [];

  const submissionId = submission._id.toString();
  const submittedAt = submission.createdAt
    ? new Date(submission.createdAt)
    : new Date();
  const formattedTime = submittedAt.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const studentDisplay = studentUser?.name
    ? `${studentUser.name}${studentUser.email ? ` (${studentUser.email})` : ''}`
    : 'A student';

  try {
    return await notifyAllAdmins(() => ({
      type: 'COLLEGE_SUBMISSION',
      category: 'college_submission',
      title: 'New College Submitted',
      message: `${submission.submittedName} (${submission.city}, ${submission.state}) submitted by ${studentDisplay} on ${formattedTime}. Submission ID: ${submissionId}`,
      actionUrl: `/admin/colleges?tab=pending&submissionId=${submissionId}`,
      actionLabel: 'Review College',
      relatedSubmissionId: submission._id,
      metadata: {
        submissionId,
        collegeName: submission.submittedName,
        state: submission.state,
        city: submission.city,
        studentId: studentUser?._id ? studentUser._id.toString() : null,
        studentName: studentUser?.name || '',
        studentEmail: studentUser?.email || '',
        submittedAt: submittedAt.toISOString(),
      },
      eventKey: `college_submission:${submissionId}`,
      isCritical: true,
    }));
  } catch (err) {
    console.error(
      `[collegeNotification] Failed to dispatch admin notification for submission ${submissionId}:`,
      err?.message || err
    );
    return [];
  }
}

export async function linkStudentToSubmission(userId, submissionId) {
  if (!userId || !submissionId) return;
  await CollegeSubmission.findByIdAndUpdate(submissionId, {
    $addToSet: { submitterIds: userId },
    ...(await CollegeSubmission.exists({ _id: submissionId, submittedBy: null })
      ? { $set: { submittedBy: userId } }
      : {}),
  });
}

// ---------- Admin College Management Services ----------

export async function adminListColleges({
  q = '',
  state = '',
  city = '',
  status = 'all',
  page = 1,
  limit = 25,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const filter = {};

  if (state) {
    const canonicalState = resolveCanonicalIndianState(state);
    if (canonicalState) {
      filter.normalizedState = normalizeCollegeText(canonicalState);
    }
  }
  if (city) {
    filter.normalizedCity = normalizeCollegeText(city);
  }
  if (status === 'active') {
    filter.isActive = true;
  } else if (status === 'inactive') {
    filter.isActive = false;
  }

  const rawQ = String(q || '').trim();
  if (rawQ) {
    const escapedRaw = escapeRegex(rawQ);
    const escapedNorm = escapeRegex(normalizeCollegeText(rawQ));
    filter.$or = [
      { name: { $regex: escapedRaw, $options: 'i' } },
      { normalizedName: { $regex: escapedNorm, $options: 'i' } },
      { city: { $regex: escapedRaw, $options: 'i' } },
      { state: { $regex: escapedRaw, $options: 'i' } },
      { collegeCode: { $regex: escapedRaw, $options: 'i' } },
      { aisheCode: { $regex: escapedRaw, $options: 'i' } },
    ];
  }

  const [total, items] = await Promise.all([
    College.countDocuments(filter),
    College.find(filter)
      .sort({ updatedAt: -1, name: 1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit),
  ]);

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function adminCreateVerifiedCollege(body = {}, adminUser) {
  const name = String(body.name || '').replace(/\s+/g, ' ').trim();
  const normalizedName = normalizeCollegeText(name);
  const loc = normalizeCollegeLocation(body.state, body.city);

  if (name.length < 3 || !normalizedName) {
    throw new ApiError(400, 'College name must be at least 3 characters.');
  }
  if (!loc.state || !loc.city) {
    throw new ApiError(400, 'Valid state and city are required.');
  }

  const duplicate = await College.findOne({
    normalizedName,
    normalizedState: loc.normalizedState,
    normalizedCity: loc.normalizedCity,
  });
  if (duplicate) {
    throw new ApiError(
      409,
      `A college named "${duplicate.name}" already exists in ${duplicate.city}, ${duplicate.state}.`
    );
  }

  const college = await College.create({
    collegeCode: generateUniqueCollegeCode(body.aisheCode),
    aisheCode: String(body.aisheCode || '').trim(),
    name,
    normalizedName,
    state: loc.state,
    normalizedState: loc.normalizedState,
    city: loc.city,
    normalizedCity: loc.normalizedCity,
    category: String(body.category || 'colleges').trim(),
    institutionType: String(body.institutionType || '').trim(),
    management: String(body.management || '').trim(),
    website: String(body.website || '').trim(),
    source: 'Admin Manual Entry',
    verificationStatus: 'verified',
    isActive: true,
    verifiedBy: adminUser._id,
    verifiedAt: new Date(),
  });

  await CollegeAuditLog.create({
    action: 'COLLEGE_CREATED',
    actorId: adminUser._id,
    actorRole: adminUser.role,
    actorName: adminUser.name,
    collegeId: college._id,
    details: { name: college.name, state: college.state, city: college.city },
  });

  return college;
}

export async function adminUpdateCollege(collegeId, body = {}, adminUser) {
  if (!mongoose.Types.ObjectId.isValid(String(collegeId))) {
    throw new ApiError(400, 'Invalid college ID.');
  }
  const college = await College.findById(collegeId);
  if (!college) {
    throw new ApiError(404, 'College not found.');
  }

  const nextName =
    body.name !== undefined
      ? String(body.name || '').replace(/\s+/g, ' ').trim()
      : college.name;
  const nextStateRaw = body.state !== undefined ? body.state : college.state;
  const nextCityRaw = body.city !== undefined ? body.city : college.city;
  const loc = normalizeCollegeLocation(nextStateRaw, nextCityRaw);
  const nextNormName = normalizeCollegeText(nextName);

  if (nextName.length < 3 || !nextNormName) {
    throw new ApiError(400, 'College name must be at least 3 characters.');
  }
  if (!loc.state || !loc.city) {
    throw new ApiError(400, 'Valid state and city are required.');
  }

  const dup = await College.findOne({
    _id: { $ne: college._id },
    normalizedName: nextNormName,
    normalizedState: loc.normalizedState,
    normalizedCity: loc.normalizedCity,
  });
  if (dup) {
    throw new ApiError(
      409,
      'Another verified college with the same normalized name already exists in this city and state.'
    );
  }

  const wasActive = college.isActive;
  college.name = nextName;
  college.normalizedName = nextNormName;
  college.state = loc.state;
  college.normalizedState = loc.normalizedState;
  college.city = loc.city;
  college.normalizedCity = loc.normalizedCity;
  if (body.category !== undefined) college.category = String(body.category || '').trim();
  if (body.institutionType !== undefined) {
    college.institutionType = String(body.institutionType || '').trim();
  }
  if (body.management !== undefined) {
    college.management = String(body.management || '').trim();
  }
  if (body.website !== undefined) college.website = String(body.website || '').trim();
  if (typeof body.isActive === 'boolean') {
    college.isActive = body.isActive;
    college.verificationStatus = body.isActive ? 'verified' : 'inactive';
  }

  await college.save();

  await User.updateMany(
    { collegeId: college._id },
    {
      $set: {
        collegeName: college.name,
        college: college.name,
        state: college.state,
        city: college.city,
      },
    }
  );

  const action =
    typeof body.isActive === 'boolean' && body.isActive !== wasActive
      ? body.isActive
        ? 'COLLEGE_ACTIVATED'
        : 'COLLEGE_DEACTIVATED'
      : 'COLLEGE_UPDATED';

  await CollegeAuditLog.create({
    action,
    actorId: adminUser._id,
    actorRole: adminUser.role,
    actorName: adminUser.name,
    collegeId: college._id,
    details: {
      name: college.name,
      state: college.state,
      city: college.city,
      isActive: college.isActive,
    },
  });

  return college;
}

export async function adminListCollegeSubmissions({
  status = 'pending',
  q = '',
  page = 1,
  limit = 25,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const filter = {};

  if (status && status !== 'all') {
    filter.status = status;
  }

  const rawQ = String(q || '').trim();
  if (rawQ) {
    const escaped = escapeRegex(rawQ);
    filter.$or = [
      { submittedName: { $regex: escaped, $options: 'i' } },
      { city: { $regex: escaped, $options: 'i' } },
      { state: { $regex: escaped, $options: 'i' } },
    ];
  }

  const [total, submissions] = await Promise.all([
    CollegeSubmission.countDocuments(filter),
    CollegeSubmission.find(filter)
      .populate('submittedBy', 'name email usn')
      .populate('reviewedBy', 'name email')
      .populate('linkedCollegeId', 'name state city collegeCode')
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
  ]);

  const submissionIds = submissions.map((s) => s._id);
  const studentCounts =
    submissionIds.length > 0
      ? await User.aggregate([
          { $match: { collegeSubmissionId: { $in: submissionIds } } },
          { $group: { _id: '$collegeSubmissionId', count: { $sum: 1 } } },
        ])
      : [];
  const countMap = new Map(studentCounts.map((c) => [c._id.toString(), c.count]));

  const items = submissions.map((s) => {
    const idStr = s._id.toString();
    const linkedUsersCount = countMap.get(idStr) || 0;
    const submitterArrCount = Array.isArray(s.submitterIds)
      ? s.submitterIds.length
      : 0;
    return {
      ...s,
      id: idStr,
      associatedStudentCount: Math.max(linkedUsersCount, submitterArrCount),
    };
  });

  return {
    items,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function adminApproveCollegeSubmission(submissionId, adminUser) {
  if (!adminUser || adminUser.role !== 'admin') {
    throw new ApiError(403, 'Only administrators can approve college submissions.');
  }
  if (!mongoose.Types.ObjectId.isValid(String(submissionId))) {
    throw new ApiError(400, 'Invalid submission ID.');
  }

  const submission = await CollegeSubmission.findById(submissionId);
  if (!submission) {
    throw new ApiError(404, 'College submission not found.');
  }
  if (submission.status !== 'pending') {
    throw new ApiError(
      409,
      `Submission has already been marked as ${submission.status}.`
    );
  }

  const now = new Date();
  let college = await College.findOne({
    normalizedName: submission.normalizedName,
    normalizedState: submission.normalizedState,
    normalizedCity: submission.normalizedCity,
  });

  if (college) {
    college.isActive = true;
    college.verificationStatus = 'verified';
    college.verifiedBy = adminUser._id;
    college.verifiedAt = now;
    await college.save();
  } else {
    college = await College.create({
      collegeCode: generateUniqueCollegeCode(),
      name: submission.submittedName,
      normalizedName: submission.normalizedName,
      state: submission.state,
      normalizedState: submission.normalizedState,
      city: submission.city,
      normalizedCity: submission.normalizedCity,
      category: 'custom',
      source: 'Student Custom Submission (Admin Verified)',
      verificationStatus: 'verified',
      isActive: true,
      verifiedBy: adminUser._id,
      verifiedAt: now,
    });
  }

  submission.status = 'approved';
  submission.reviewedBy = adminUser._id;
  submission.reviewedAt = now;
  submission.linkedCollegeId = college._id;
  submission.auditTrail.push({
    action: 'SUBMISSION_APPROVED',
    actorId: adminUser._id,
    actorName: adminUser.name,
    note: `Approved and linked to ${college.collegeCode}`,
    at: now,
  });
  await submission.save();

  await User.updateMany(
    { collegeSubmissionId: submission._id },
    {
      $set: {
        collegeId: college._id,
        collegeName: college.name,
        college: college.name,
        state: college.state,
        city: college.city,
        collegeSelectionType: 'verified_directory',
        collegeVerificationStatus: 'verified',
        collegeRejectionReason: '',
      },
    }
  );

  await CollegeAuditLog.create({
    action: 'SUBMISSION_APPROVED',
    actorId: adminUser._id,
    actorRole: adminUser.role,
    actorName: adminUser.name,
    collegeId: college._id,
    submissionId: submission._id,
    details: {
      submittedName: submission.submittedName,
      collegeCode: college.collegeCode,
      state: college.state,
      city: college.city,
    },
  });

  return { submission, college };
}

export async function adminRejectCollegeSubmission(
  submissionId,
  body = {},
  adminUser
) {
  if (!adminUser || adminUser.role !== 'admin') {
    throw new ApiError(403, 'Only administrators can reject college submissions.');
  }
  if (!mongoose.Types.ObjectId.isValid(String(submissionId))) {
    throw new ApiError(400, 'Invalid submission ID.');
  }

  const reason = String(body.reason || '').trim();
  if (reason.length < 5) {
    throw new ApiError(
      400,
      'A rejection reason (at least 5 characters) is required.',
      { reason: 'Rejection reason must be at least 5 characters.' }
    );
  }

  const submission = await CollegeSubmission.findById(submissionId);
  if (!submission) {
    throw new ApiError(404, 'College submission not found.');
  }
  if (submission.status !== 'pending') {
    throw new ApiError(
      409,
      `Submission has already been marked as ${submission.status}.`
    );
  }

  const now = new Date();
  submission.status = 'rejected';
  submission.reviewedBy = adminUser._id;
  submission.reviewedAt = now;
  submission.rejectionReason = reason;
  submission.auditTrail.push({
    action: 'SUBMISSION_REJECTED',
    actorId: adminUser._id,
    actorName: adminUser.name,
    note: reason,
    at: now,
  });
  await submission.save();

  // Preserve student's entered college info intact; update verification status to rejected
  await User.updateMany(
    { collegeSubmissionId: submission._id },
    {
      $set: {
        collegeId: null,
        collegeVerificationStatus: 'rejected',
        collegeRejectionReason: reason,
      },
    }
  );

  await CollegeAuditLog.create({
    action: 'SUBMISSION_REJECTED',
    actorId: adminUser._id,
    actorRole: adminUser.role,
    actorName: adminUser.name,
    submissionId: submission._id,
    reason,
    details: {
      submittedName: submission.submittedName,
      state: submission.state,
      city: submission.city,
    },
  });

  return { submission };
}

export async function adminMergeCollegeSubmission(
  submissionId,
  body = {},
  adminUser
) {
  if (!adminUser || adminUser.role !== 'admin') {
    throw new ApiError(403, 'Only administrators can merge college submissions.');
  }
  if (
    !mongoose.Types.ObjectId.isValid(String(submissionId)) ||
    !mongoose.Types.ObjectId.isValid(String(body.targetCollegeId || ''))
  ) {
    throw new ApiError(400, 'Valid submission ID and target college ID are required.');
  }

  const [submission, targetCollege] = await Promise.all([
    CollegeSubmission.findById(submissionId),
    College.findById(body.targetCollegeId),
  ]);

  if (!submission) {
    throw new ApiError(404, 'College submission not found.');
  }
  if (submission.status !== 'pending') {
    throw new ApiError(
      409,
      `Submission has already been marked as ${submission.status}.`
    );
  }
  if (
    !targetCollege ||
    !targetCollege.isActive ||
    targetCollege.verificationStatus !== 'verified'
  ) {
    throw new ApiError(400, 'Target college must be active and verified.');
  }

  const now = new Date();
  submission.status = 'merged';
  submission.reviewedBy = adminUser._id;
  submission.reviewedAt = now;
  submission.linkedCollegeId = targetCollege._id;
  submission.auditTrail.push({
    action: 'SUBMISSION_MERGED',
    actorId: adminUser._id,
    actorName: adminUser.name,
    note: `Merged into "${targetCollege.name}" (${targetCollege.collegeCode})`,
    at: now,
  });
  await submission.save();

  await User.updateMany(
    { collegeSubmissionId: submission._id },
    {
      $set: {
        collegeId: targetCollege._id,
        collegeName: targetCollege.name,
        college: targetCollege.name,
        state: targetCollege.state,
        city: targetCollege.city,
        collegeSelectionType: 'verified_directory',
        collegeVerificationStatus: 'verified',
        collegeRejectionReason: '',
      },
    }
  );

  await CollegeAuditLog.create({
    action: 'SUBMISSION_MERGED',
    actorId: adminUser._id,
    actorRole: adminUser.role,
    actorName: adminUser.name,
    collegeId: targetCollege._id,
    submissionId: submission._id,
    details: {
      submittedName: submission.submittedName,
      mergedIntoName: targetCollege.name,
      targetCollegeCode: targetCollege.collegeCode,
    },
  });

  return { submission, college: targetCollege };
}

export async function adminGetCollegeAnalytics() {
  const [
    totalDirectoryColleges,
    activeDirectoryColleges,
    pendingSubmissionsCount,
    verifiedStudentAgg,
    statusBreakdown,
    stateBreakdown,
    cityBreakdown,
    recentAuditLogs,
    eventRegDocs,
  ] = await Promise.all([
    College.countDocuments(),
    College.countDocuments({ isActive: true, verificationStatus: 'verified' }),
    CollegeSubmission.countDocuments({ status: 'pending' }),
    User.aggregate([
      {
        $match: {
          role: 'student',
          collegeId: { $ne: null },
          collegeVerificationStatus: 'verified',
        },
      },
      {
        $group: {
          _id: '$collegeId',
          studentCount: { $sum: 1 },
        },
      },
      { $sort: { studentCount: -1 } },
      { $limit: 50 },
      {
        $lookup: {
          from: 'colleges',
          localField: '_id',
          foreignField: '_id',
          as: 'college',
        },
      },
      { $unwind: '$college' },
    ]),
    User.aggregate([
      { $match: { role: 'student' } },
      {
        $group: {
          _id: '$collegeVerificationStatus',
          count: { $sum: 1 },
        },
      },
    ]),
    User.aggregate([
      { $match: { role: 'student', state: { $ne: '' } } },
      {
        $group: {
          _id: '$state',
          verifiedStudents: {
            $sum: {
              $cond: [{ $eq: ['$collegeVerificationStatus', 'verified'] }, 1, 0],
            },
          },
          unverifiedStudents: {
            $sum: {
              $cond: [{ $ne: ['$collegeVerificationStatus', 'verified'] }, 1, 0],
            },
          },
          totalStudents: { $sum: 1 },
        },
      },
      { $sort: { totalStudents: -1 } },
    ]),
    User.aggregate([
      {
        $match: {
          role: 'student',
          state: { $ne: '' },
          city: { $ne: '' },
        },
      },
      {
        $group: {
          _id: { state: '$state', city: '$city' },
          verifiedStudents: {
            $sum: {
              $cond: [{ $eq: ['$collegeVerificationStatus', 'verified'] }, 1, 0],
            },
          },
          totalStudents: { $sum: 1 },
        },
      },
      { $sort: { totalStudents: -1 } },
      { $limit: 25 },
    ]),
    CollegeAuditLog.find().sort({ createdAt: -1 }).limit(30).lean(),
    Registration.find({ status: { $in: ['pending', 'approved'] } })
      .select('registrationType participant teamLeader members')
      .lean(),
  ]);

  // Event participation counts per verified collegeId (strictly distinct by collegeId)
  const participationByCollegeId = new Map();
  let unverifiedParticipations = 0;

  for (const reg of eventRegDocs) {
    const participants =
      reg.registrationType === 'team'
        ? [reg.teamLeader, ...(reg.members || [])].filter(Boolean)
        : [reg.participant].filter(Boolean);
    for (const p of participants) {
      if (p.collegeId && p.collegeVerificationStatus === 'verified') {
        const key = p.collegeId.toString();
        participationByCollegeId.set(
          key,
          (participationByCollegeId.get(key) || 0) + 1
        );
      } else {
        unverifiedParticipations += 1;
      }
    }
  }

  // Merge participation counts even for verified colleges that had event participations
  const collegeStatMap = new Map();
  for (const row of verifiedStudentAgg) {
    const cid = row._id.toString();
    collegeStatMap.set(cid, {
      collegeId: cid,
      collegeCode: row.college.collegeCode,
      name: row.college.name,
      state: row.college.state,
      city: row.college.city,
      studentCount: row.studentCount,
      eventParticipations: participationByCollegeId.get(cid) || 0,
    });
  }

  const missingCollegeIds = Array.from(participationByCollegeId.keys()).filter(
    (id) => !collegeStatMap.has(id)
  );
  if (missingCollegeIds.length > 0) {
    const extraColleges = await College.find({
      _id: { $in: missingCollegeIds },
    })
      .select('_id collegeCode name state city')
      .lean();
    for (const c of extraColleges) {
      const cid = c._id.toString();
      collegeStatMap.set(cid, {
        collegeId: cid,
        collegeCode: c.collegeCode,
        name: c.name,
        state: c.state,
        city: c.city,
        studentCount: 0,
        eventParticipations: participationByCollegeId.get(cid) || 0,
      });
    }
  }

  const statusMap = new Map(statusBreakdown.map((s) => [s._id || 'legacy', s.count]));

  return {
    summary: {
      totalDirectoryColleges,
      activeDirectoryColleges,
      pendingSubmissionsCount,
      verifiedStudentsCount: statusMap.get('verified') || 0,
      pendingStudentsCount: statusMap.get('pending') || 0,
      rejectedStudentsCount: statusMap.get('rejected') || 0,
      legacyStudentsCount: statusMap.get('legacy') || 0,
      unverifiedEventParticipations: unverifiedParticipations,
    },
    verifiedCollegesBreakdown: Array.from(collegeStatMap.values()).sort(
      (a, b) =>
        b.studentCount - a.studentCount ||
        b.eventParticipations - a.eventParticipations
    ),
    stateDistribution: stateBreakdown.map((s) => ({
      state: s._id,
      verifiedStudents: s.verifiedStudents,
      unverifiedStudents: s.unverifiedStudents,
      totalStudents: s.totalStudents,
    })),
    cityDistribution: cityBreakdown.map((c) => ({
      state: c._id.state,
      city: c._id.city,
      verifiedStudents: c.verifiedStudents,
      totalStudents: c.totalStudents,
    })),
    recentAuditLogs,
  };
}
