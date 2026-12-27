import { AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  INVALID_PHONE_MESSAGE,
  VALID_PHONE_MESSAGE,
  validatePhoneNumber,
} from '../utils/validation';

export default function PhoneValidationFeedback({
  value = '',
  error = '',
  required = true,
  touched = false,
}) {
  const raw = value === undefined || value === null ? '' : String(value);
  const hasTyped = raw.length > 0;
  const check = validatePhoneNumber(raw, { required });

  if (error) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        <span>{error}</span>
      </p>
    );
  }

  if (!hasTyped && !touched) {
    return null;
  }

  if (check.isValid && hasTyped) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-600">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        <span>{VALID_PHONE_MESSAGE}</span>
      </p>
    );
  }

  if (!check.isValid) {
    return (
      <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        <span>{INVALID_PHONE_MESSAGE}</span>
      </p>
    );
  }

  return null;
}
