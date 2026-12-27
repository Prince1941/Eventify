import {
  ArrowLeft,
  Building2,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import PasswordStrengthIndicator from '../components/PasswordStrengthIndicator';
import PhoneValidationFeedback from '../components/PhoneValidationFeedback';
import SmartCollegeSelector from '../components/SmartCollegeSelector';
import { useAuth } from '../context/AuthContext';
import {
  ACADEMIC_YEAR_OPTIONS,
  DEPARTMENT_OPTIONS,
} from '../data/initialData';
import {
  evaluatePasswordStrength,
  INVALID_PHONE_MESSAGE,
  PASSWORD_REQUIREMENTS_MESSAGE,
  validatePhoneNumber,
} from '../utils/validation';

export default function LoginPage() {
  const {
    user,
    isAuthenticated,
    login,
    register,
    requestPasswordReset,
    resetPassword,
  } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('resetToken') || '';
  const initialModeParam = searchParams.get('mode');

  const [mode, setMode] = useState(
    initialToken
      ? 'reset'
      : initialModeParam === 'register'
        ? 'register'
        : 'login'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [department, setDepartment] = useState(DEPARTMENT_OPTIONS[0]);
  const [year, setYear] = useState(ACADEMIC_YEAR_OPTIONS[0]);
  const [usn, setUsn] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneTouched, setPhoneTouched] = useState(false);

  const [resetToken, setResetToken] = useState(initialToken);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showConfirmResetPassword, setShowConfirmResetPassword] =
    useState(false);

  const [collegeSelection, setCollegeSelection] = useState({
    state: '',
    city: '',
    collegeSelectionType: '',
    collegeId: null,
    collegeSubmissionId: null,
    collegeName: '',
    customCollegeName: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  if (isAuthenticated) {
    const dest =
      user.role === 'admin'
        ? '/admin'
        : user.role === 'organizer'
          ? '/admin/scanner'
          : '/student';
    return <Navigate to={dest} replace />;
  }

  const signupPasswordEval = evaluatePasswordStrength(password);
  const signupPhoneCheck = validatePhoneNumber(phone, { required: true });
  const resetPasswordEval = evaluatePasswordStrength(resetPasswordVal);
  const resetPasswordsMatch =
    resetPasswordVal.length > 0 && resetPasswordVal === confirmResetPassword;

  const isSubmitDisabled =
    submitting ||
    (mode === 'register' &&
      (!signupPasswordEval.isValid || !signupPhoneCheck.isValid)) ||
    (mode === 'reset' &&
      (!resetToken.trim() ||
        !resetPasswordEval.isValid ||
        !resetPasswordsMatch));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (mode === 'register') {
      setPhoneTouched(true);
      if (!signupPasswordEval.isValid) {
        setError(PASSWORD_REQUIREMENTS_MESSAGE);
        return;
      }
      if (!signupPhoneCheck.isValid) {
        setError(INVALID_PHONE_MESSAGE);
        return;
      }
      if (!collegeSelection.state || !collegeSelection.city) {
        setError('Please select your State and City before signing up.');
        return;
      }
      if (
        !collegeSelection.collegeId &&
        (!collegeSelection.customCollegeName ||
          collegeSelection.customCollegeName.trim().length < 3)
      ) {
        setError(
          'Please select a college from the directory or enter your college name manually.'
        );
        return;
      }
    }

    if (mode === 'reset') {
      if (!resetPasswordEval.isValid) {
        setError(PASSWORD_REQUIREMENTS_MESSAGE);
        return;
      }
      if (!resetPasswordsMatch) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);

    try {
      if (mode === 'forgot') {
        const res = await requestPasswordReset(email);
        if (!res.success) {
          setError(res.message);
          return;
        }
        if (res.resetTokenPreview) {
          setResetToken(res.resetTokenPreview);
        }
        setSuccessMessage(
          res.resetTokenPreview
            ? `${res.message} Development reset token: ${res.resetTokenPreview}`
            : res.message
        );
        setMode('reset');
        return;
      }

      if (mode === 'reset') {
        const res = await resetPassword({
          email: email.trim() || undefined,
          token: resetToken.trim(),
          newPassword: resetPasswordVal,
        });
        if (!res.success) {
          setError(res.message);
          return;
        }
        setResetToken('');
        setResetPasswordVal('');
        setConfirmResetPassword('');
        setPassword('');
        setMode('login');
        setSuccessMessage(res.message);
        return;
      }

      const result =
        mode === 'login'
          ? await login(email, password)
          : await register({
              name,
              email,
              password,
              department,
              year,
              usn,
              phone,
              state: collegeSelection.state,
              city: collegeSelection.city,
              collegeSelectionType:
                collegeSelection.collegeSelectionType ||
                (collegeSelection.collegeId ? 'verified_directory' : 'custom_pending'),
              collegeId: collegeSelection.collegeId || undefined,
              collegeSubmissionId:
                collegeSelection.collegeSubmissionId || undefined,
              customCollegeName:
                collegeSelection.collegeSelectionType === 'custom_pending'
                  ? collegeSelection.customCollegeName
                  : undefined,
            });

      if (!result.success) {
        setError(result.message);
        return;
      }

      const dest =
        result.user.role === 'admin'
          ? '/admin'
          : result.user.role === 'organizer'
            ? '/admin/scanner'
            : '/student';
      navigate(dest, {
        replace: true,
      });
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoCredentials(demoEmail, demoPassword) {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
    setSuccessMessage('');
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-slate-100 px-4 py-10">
      <div
        className={`w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-lg transition-all sm:p-8 ${
          mode === 'register' ? 'max-w-lg' : 'max-w-md'
        }`}
      >
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <CalendarDays className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Eventify</h1>
          <p className="mt-1 text-sm text-slate-500">
            College Event Management System
          </p>
        </div>

        {(mode === 'login' || mode === 'register') && (
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setSuccessMessage('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                mode === 'login'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setSuccessMessage('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                mode === 'register'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Student Sign Up
            </button>
          </div>
        )}

        {(mode === 'forgot' || mode === 'reset') && (
          <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                {mode === 'forgot'
                  ? 'Forgot Password'
                  : 'Reset Your Password'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setSuccessMessage('');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Sign In
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {successMessage && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium break-all text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pr-3 pl-9 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@eventify.com"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pr-3 pl-9 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-700"
                >
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError('');
                      setSuccessMessage('');
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'register'
                      ? 'Create a strong password'
                      : 'Enter your password'
                  }
                  className="w-full rounded-lg border border-slate-300 py-2.5 pr-10 pl-9 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {mode === 'register' && (
                <PasswordStrengthIndicator password={password} />
              )}
            </div>
          )}

          {mode === 'reset' && (
            <>
              <div>
                <label
                  htmlFor="reset-token"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Reset Verification Token
                </label>
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste your password reset token"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-new-password"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  New Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reset-new-password"
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    value={resetPasswordVal}
                    onChange={(e) => setResetPasswordVal(e.target.value)}
                    placeholder="Create a strong new password"
                    className="w-full rounded-lg border border-slate-300 py-2.5 pr-10 pl-9 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((prev) => !prev)}
                    aria-label={
                      showResetPassword
                        ? 'Hide new password'
                        : 'Show new password'
                    }
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                  >
                    {showResetPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <PasswordStrengthIndicator password={resetPasswordVal} />
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="reset-confirm-password"
                    type={showConfirmResetPassword ? 'text' : 'password'}
                    required
                    value={confirmResetPassword}
                    onChange={(e) => setConfirmResetPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className={`w-full rounded-lg border py-2.5 pr-10 pl-9 text-sm outline-none transition focus:ring-2 ${
                      confirmResetPassword && !resetPasswordsMatch
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmResetPassword((prev) => !prev)
                    }
                    aria-label={
                      showConfirmResetPassword
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirmResetPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {confirmResetPassword && !resetPasswordsMatch && (
                  <p className="mt-1 text-xs text-red-600">
                    Passwords do not match.
                  </p>
                )}
              </div>
            </>
          )}

          {mode === 'register' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="usn"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    USN / Student ID
                  </label>
                  <input
                    id="usn"
                    type="text"
                    value={usn}
                    onChange={(e) => setUsn(e.target.value)}
                    placeholder="1TD24CS099"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="phone"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Phone Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(e) => {
                      setPhoneTouched(true);
                      setPhone(e.target.value);
                    }}
                    onBlur={() => setPhoneTouched(true)}
                    placeholder="9876543210"
                    className={`w-full rounded-lg border px-3 py-2 text-sm outline-none transition focus:ring-2 ${
                      phoneTouched && !signupPhoneCheck.isValid
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                        : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                    }`}
                  />
                  <PhoneValidationFeedback
                    value={phone}
                    required
                    touched={phoneTouched}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="department"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Department
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <select
                      id="department"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 py-2 pr-2 pl-8 text-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    >
                      {DEPARTMENT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="year"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Academic Year
                  </label>
                  <select
                    id="year"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    {ACADEMIC_YEAR_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <SmartCollegeSelector
                value={collegeSelection}
                onChange={setCollegeSelection}
              />
            </>
          )}

          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login'
              ? 'Sign In'
              : mode === 'register'
                ? 'Create Student Account'
                : mode === 'forgot'
                  ? 'Send Reset Token'
                  : 'Reset Password'}
          </button>

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setError('');
              }}
              className="w-full text-center text-xs font-medium text-slate-500 hover:text-indigo-600"
            >
              Already have a reset token? Enter it now
            </button>
          )}
        </form>

        {import.meta.env.DEV && mode === 'login' && (
          <div className="mt-6 border-t border-slate-200 pt-5">
            <p className="mb-3 text-center text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Quick Fill Demo Accounts
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  fillDemoCredentials('student@eventify.com', 'student123')
                }
                className="flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 transition hover:bg-emerald-100"
              >
                <UserCheck className="h-4 w-4" />
                Student Demo
              </button>
              <button
                type="button"
                onClick={() =>
                  fillDemoCredentials('admin@eventify.com', 'admin123')
                }
                className="flex items-center justify-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Demo
              </button>
            </div>
            <div className="mt-3 space-y-1 text-center text-xs text-slate-500">
              <p>Student: student@eventify.com / student123</p>
              <p>Admin: admin@eventify.com / admin123</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
