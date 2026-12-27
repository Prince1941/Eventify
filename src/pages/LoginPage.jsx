import {
  Building2,
  CalendarDays,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import SmartCollegeSelector from '../components/SmartCollegeSelector';
import { useAuth } from '../context/AuthContext';
import {
  ACADEMIC_YEAR_OPTIONS,
  DEPARTMENT_OPTIONS,
} from '../data/initialData';

export default function LoginPage() {
  const { user, isAuthenticated, login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState(DEPARTMENT_OPTIONS[0]);
  const [year, setYear] = useState(ACADEMIC_YEAR_OPTIONS[0]);
  const [usn, setUsn] = useState('');
  const [phone, setPhone] = useState('');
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

  if (isAuthenticated) {
    const dest =
      user.role === 'admin'
        ? '/admin'
        : user.role === 'organizer'
          ? '/admin/scanner'
          : '/student';
    return <Navigate to={dest} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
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

    setSubmitting(true);

    try {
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

        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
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

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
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

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                type="password"
                required
                minLength={mode === 'register' ? 6 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'register'
                    ? 'Minimum 6 characters'
                    : 'Enter your password'
                }
                className="w-full rounded-lg border border-slate-300 py-2.5 pr-3 pl-9 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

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
                    Phone Number
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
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
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? 'Sign In' : 'Create Student Account'}
          </button>
        </form>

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
      </div>
    </div>
  );
}
