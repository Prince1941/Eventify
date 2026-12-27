export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
export const INVALID_PHONE_MESSAGE =
  'Enter a valid 10-digit Indian mobile number.';
export const VALID_PHONE_MESSAGE = 'Valid phone number.';
export const PASSWORD_REQUIREMENTS_MESSAGE =
  'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.';

/**
 * Validates Indian 10-digit mobile numbers starting with 6, 7, 8, or 9.
 * Rejects spaces, alphabets, symbols, leading/trailing whitespace, or != 10 digits.
 */
export function validatePhoneNumber(value, { required = true } = {}) {
  const raw = value === undefined || value === null ? '' : String(value);

  if (raw === '') {
    if (required) {
      return {
        isValid: false,
        error: INVALID_PHONE_MESSAGE,
        message: INVALID_PHONE_MESSAGE,
      };
    }
    return { isValid: true, error: '', message: '' };
  }

  const isValid = INDIAN_MOBILE_REGEX.test(raw);
  return {
    isValid,
    error: isValid ? '' : INVALID_PHONE_MESSAGE,
    message: isValid ? VALID_PHONE_MESSAGE : INVALID_PHONE_MESSAGE,
  };
}

/**
 * Evaluates new password strength against the 5 security requirements.
 */
export function evaluatePasswordStrength(password = '') {
  const pwd = String(password || '');
  const requirements = [
    {
      key: 'uppercase',
      label: 'Uppercase letter',
      met: /[A-Z]/.test(pwd),
    },
    {
      key: 'lowercase',
      label: 'Lowercase letter',
      met: /[a-z]/.test(pwd),
    },
    {
      key: 'number',
      label: 'Number',
      met: /[0-9]/.test(pwd),
    },
    {
      key: 'special',
      label: 'Special character',
      met: /[^A-Za-z0-9\s]/.test(pwd),
    },
    {
      key: 'minLength',
      label: 'Minimum 8 characters',
      met: pwd.length >= 8,
    },
  ];

  const metCount = requirements.filter((item) => item.met).length;
  const isValid = metCount === requirements.length;
  const level = isValid ? 'Strong' : metCount >= 3 ? 'Medium' : 'Weak';

  return {
    requirements,
    metCount,
    totalCount: requirements.length,
    isValid,
    level,
    percent: Math.round((metCount / requirements.length) * 100),
  };
}
