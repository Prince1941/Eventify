import { ApiError } from '../middleware/errorMiddleware.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?[0-9\s-]{10,15}$/;
const VALID_CATEGORIES = [
  'Technical',
  'Cultural',
  'Workshop',
  'Sports',
  'Seminar',
  'Other',
];

export function validateRegisterInput(body = {}) {
  const errors = {};
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (name.length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Please provide a valid email address.';
  }
  if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  if (Object.keys(errors).length > 0) {
    throw new ApiError(400, 'Invalid signup details.', errors);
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
  const phone = String(participant.phone || '').trim();
  const digits = phone.replace(/\D/g, '');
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
    errors.phone = `${label} phone number is required.`;
  } else if (phone && (!PHONE_REGEX.test(phone) || digits.length < 10)) {
    errors.phone = `${label} phone number must have at least 10 digits.`;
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
