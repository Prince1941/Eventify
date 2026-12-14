import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function LoginPage() {
  const { user, isAuthenticated, login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  if (isAuthenticated) {
    return (
      <Navigate to={user.role === 'admin' ? '/admin' : '/student'} replace />
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      const msg = 'Please enter both your email address and password.';
      setError(msg);
      toast.error('Validation error', msg);
      return;
    }

    const result = login(email, password);
    if (!result.success) {
      setError(result.message);
      toast.error('Sign in failed', result.message);
      return;
    }

    toast.success(
      'Login successful',
      `Welcome back, ${result.user.name}.`
    );

    navigate(result.user.role === 'admin' ? '/admin' : '/student', {
      replace: true,
    });
  }

  function fillDemoCredentials(demoEmail, demoPassword, label) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
    toast.info(`${label} credentials filled`, 'Click Sign In to continue.');
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-50 px-4 py-10 sm:px-6">
      {/* Subtle SaaS ambient background */}
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-200/40 via-violet-200/40 to-blue-200/40 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="relative z-10 grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5 md:grid-cols-5"
      >
        {/* Left Brand Panel */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-8 text-white md:col-span-2 md:flex">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                <CalendarDays className="h-5 w-5" />
              </div>
              <span className="text-xl font-bold tracking-tight">Eventify</span>
            </div>

            <h2 className="mt-8 text-2xl font-bold leading-snug">
              Campus events, seamlessly organized.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-indigo-100">
              Discover hackathons, cultural nights, workshops, and seminars
              across your college in one unified workspace.
            </p>
          </div>

          <div className="space-y-3 border-t border-white/15 pt-6 text-xs text-indigo-100">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Instant 1-click event registration
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Real-time seat availability tracking
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-200" />
              Dedicated Student &amp; Admin workspaces
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="p-6 sm:p-8 md:col-span-3 md:p-10">
          <div className="mb-6">
            <div className="mb-3 flex items-center gap-2.5 md:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
                <CalendarDays className="h-5 w-5" />
              </div>
              <span className="text-lg font-bold text-slate-900">Eventify</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Sign in to your account
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Use your college credentials or select a demo role below.
            </p>
          </div>

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@eventify.com"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:outline-none focus:ring-3 focus:ring-indigo-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-10 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:outline-none focus:ring-3 focus:ring-indigo-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full">
              Sign In
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-7 border-t border-slate-100 pt-5">
            <p className="mb-3 text-center text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Quick Fill Demo Accounts
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  fillDemoCredentials(
                    'student@eventify.com',
                    'student123',
                    'Student'
                  )
                }
                className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-800 transition-all hover:bg-emerald-100"
              >
                <UserCheck className="h-4 w-4" />
                Student Demo
              </button>
              <button
                type="button"
                onClick={() =>
                  fillDemoCredentials('admin@eventify.com', 'admin123', 'Admin')
                }
                className="flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs font-semibold text-amber-800 transition-all hover:bg-amber-100"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Demo
              </button>
            </div>
            <div className="mt-3 space-y-0.5 text-center text-[11px] text-slate-400">
              <p>Student: student@eventify.com / student123</p>
              <p>Admin: admin@eventify.com / admin123</p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
