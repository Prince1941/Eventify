import { ApiError } from '../middleware/errorMiddleware.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
export const INVALID_PHONE_MESSAGE =
  'Enter a valid 10-digit Indian mobile number.';
export const PASSWORD_REQUIREMENTS_MESSAGE =
  'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.';

const VALID_CATEGORIES = [
  'Technical',
  'Cultural',
  'Workshop',
  'Sports',
  'Seminar',
  'Other',
];

export function isValidIndianPhone(value) {
  return INDIAN_MOBILE_REGEX.test(String(value ?? ''));
}

export function evaluatePasswordStrength(password = '') {
  const pwd = String(password || '');
  const checks = {
    uppercase: /[A-Z]/.test(pwd),
    lowercase: /[a-z]/.test(pwd),
    number: /[0-9]/.test(pwd),
    special: /[^A-Za-z0-9\s]/.test(pwd),
    minLength: pwd.length >= 8,
  };
  const score = Object.values(checks).filter(Boolean).length;
  const isValid = score === 5;
  const level = isValid ? 'Strong' : score >= 3 ? 'Medium' : 'Weak';
  return { checks, score, isValid, level };
}

export function validateRegisterInput(body = {}) {
  const errors = {};
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const rawPhone =
    body.phone === undefined || body.phone === null ? '' : String(body.phone);

  if (name.length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Please provide a valid email address.';
  }
  if (!evaluatePasswordStrength(password).isValid) {
    errors.password = PASSWORD_REQUIREMENTS_MESSAGE;
  }
  if (!isValidIndianPhone(rawPhone)) {
    errors.phone = INVALID_PHONE_MESSAGE;
  }

  if (Object.keys(errors).length > 0) {
    const firstMsg = Object.values(errors)[0];
    throw new ApiError(400, firstMsg || 'Invalid signup details.', errors);
  }
}

export function validateChangePasswordInput(body = {}) {
  const errors = {};
  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');

  if (!currentPassword) {
    errors.currentPassword = 'Current password is required.';
  }
  if (!evaluatePasswordStrength(newPassword).isValid) {
    errors.newPassword = PASSWORD_REQUIREMENTS_MESSAGE;
  }

  if (Object.keys(errors).length > 0) {
    const firstMsg = Object.values(errors)[0];
    throw new ApiError(
      400,
      firstMsg || 'Invalid password update details.',
      errors
    );
  }
}

export function validateResetPasswordInput(body = {}) {
  const errors = {};
  const token = String(body.token || '').trim();
  const newPassword = String(body.newPassword || '');

  if (!token) {
    errors.token = 'Password reset token is required.';
  }
  if (!evaluatePasswordStrength(newPassword).isValid) {
    errors.newPassword = PASSWORD_REQUIREMENTS_MESSAGE;
  }

  if (Object.keys(errors).length > 0) {
    const firstMsg = Object.values(errors)[0];
    throw new ApiError(
      400,
      firstMsg || 'Invalid password reset details.',
      errors
    );
  }
}

export function validateLoginInput(body = {}) {
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!EMAIL_REGEX.test(email) || !password) {
    throw new ApiError(400, 'Valid email and password are required.');
  }
}

export function validateEventInput(body = {}) {
  const errors = {};

  if (!String(body.title || '').trim() || String(body.title).trim().length < 3) {
    errors.title = 'Event title must be at least 3 characters.';
  }
  if (
    !String(body.description || '').trim() ||
    String(body.description).trim().length < 10
  ) {
    errors.description = 'Description must be at least 10 characters.';
  }
  if (body.category && !VALID_CATEGORIES.includes(body.category)) {
    errors.category = 'Invalid event category.';
  }
  if (!String(body.date || '').trim()) {
    errors.date = 'Event date is required.';
  }
  if (!String(body.time || '').trim()) {
    errors.time = 'Event time is required.';
  }
  if (!String(body.venue || '').trim()) {
    errors.venue = 'Venue is required.';
  }
  if (!String(body.organizer || '').trim()) {
    errors.organizer = 'Organizer is required.';
  }

  const capacity = Number(body.capacity);
  if (!Number.isInteger(capacity) || capacity < 1) {
    errors.capacity = 'Capacity must be a whole number of at least 1.';
  }

  const regType = body.registrationType || 'individual';
  if (!['individual', 'team', 'both'].includes(regType)) {
    errors.registrationType = 'Invalid registration type.';
  }

  if (regType !== 'individual') {
    const minTeam = Number(body.minTeamSize ?? 2);
    const maxTeam = Number(body.maxTeamSize ?? 4);
    if (!Number.isInteger(minTeam) || minTeam < 2) {
      errors.minTeamSize = 'Minimum team size must be at least 2.';
    }
    if (!Number.isInteger(maxTeam) || maxTeam < minTeam) {
      errors.maxTeamSize = 'Maximum team size must be >= minimum team size.';
    } else if (Number.isInteger(capacity) && maxTeam > capacity) {
      errors.maxTeamSize = 'Maximum team size cannot exceed event capacity.';
    }
  }

  if (
    body.registrationDeadline &&
    body.date &&
    String(body.registrationDeadline) > String(body.date)
  ) {
    errors.registrationDeadline =
      'Registration deadline cannot be after the event date.';
  }

  if (Object.keys(errors).length > 0) {
    throw new ApiError(400, 'Event validation failed.', errors);
  }
}

export function validateParticipantObject(
  participant = {},
  requiredFields = ['name', 'email', 'phone', 'college', 'department', 'academicYear', 'usn'],
  label = 'Participant'
) {
  const errors = {};
  const isReq = (key) =>
    requiredFields.length === 0 || requiredFields.includes(key);

  const name = String(participant.name || '').trim();
  const email = String(participant.email || '').trim().toLowerCase();
  const phone =
    participant.phone === undefined || participant.phone === null
      ? ''
      : String(participant.phone);
  const usn = String(participant.usn || '').trim().toUpperCase();
  const department = String(participant.department || '').trim();
  const academicYear = String(participant.academicYear || '').trim();
  const college = String(participant.college || '').trim();

  if (isReq('name') && !name) {
    errors.name = `${label} full name is required.`;
  }
  if (isReq('email') && !email) {
    errors.email = `${label} email is required.`;
  } else if (email && !EMAIL_REGEX.test(email)) {
    errors.email = `${label} email address is invalid.`;
  }

  if (isReq('phone') && !phone) {
    errors.phone = INVALID_PHONE_MESSAGE;
  } else if (phone && !isValidIndianPhone(phone)) {
    errors.phone = INVALID_PHONE_MESSAGE;
  }

  if (isReq('usn') && !usn) {
    errors.usn = `${label} USN / Student ID is required.`;
  }
  if (isReq('department') && !department) {
    errors.department = `${label} department is required.`;
  }
  if (isReq('academicYear') && !academicYear) {
    errors.academicYear = `${label} academic year is required.`;
  }
  if (isReq('college') && !college) {
    errors.college = `${label} college name is required.`;
  }

  return {
    errors,
    normalized: {
      name,
      email,
      phone,
      usn,
      department,
      academicYear,
      college,
    },
  };
}
