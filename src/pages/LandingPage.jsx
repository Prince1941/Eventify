import {
  ArrowRight,
  Award,
  Bot,
  Building2,
  CalendarDays,
  CheckCircle2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import {
  SceneErrorBoundary,
  useSceneCapabilities,
} from '../components/three/SceneBoundary';

const HeroEventScene = lazy(() =>
  import('../components/three/HeroEventScene')
);

const HIGHLIGHTS = [
  {
    icon: Ticket,
    title: '3D Digital QR Passes',
    desc: 'SHA-256 encrypted entry passes generated on approval with instant mobile gate validation.',
    accent: 'bg-indigo-50 text-indigo-600 ring-indigo-100',
  },
  {
    icon: Building2,
    title: '71,615+ AISHE Directory',
    desc: 'State, city, and college verification across all 36 Indian States & UTs with admin moderation.',
    accent: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  },
  {
    icon: Bot,
    title: 'Role-Scoped AI Assistant',
    desc: 'Grounded MongoDB Q&A, schedule conflict optimization, popularity forecasts & team matching.',
    accent: 'bg-violet-50 text-violet-600 ring-violet-100',
  },
  {
    icon: Award,
    title: 'Attendance-Verified Certificates',
    desc: 'Automatic A4 PDF credentials, leaderboards, badges, and public QR verification.',
    accent: 'bg-amber-50 text-amber-600 ring-amber-100',
  },
];

function HeroStaticFallback() {
  return (
    <div className="relative flex h-full w-full items-center justify-center p-6">
      <div className="animate-float-subtle relative w-full max-w-xs rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-5 text-white shadow-xl">
        <div className="flex items-center justify-between text-xs text-indigo-100">
          <span className="font-semibold tracking-wider uppercase">
            Eventify Official Pass
          </span>
          <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
            VERIFIED
          </span>
        </div>
        <p className="mt-3 text-lg font-bold">Campus Innovation Summit</p>
        <div className="mt-4 flex items-center justify-between rounded-xl bg-white/10 p-3 backdrop-blur-xs">
          <div>
            <p className="text-[11px] text-indigo-100">Pass Code</p>
            <p className="font-mono text-xs font-bold">PASS-2026-8412</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white text-indigo-700">
            <QrCode className="h-6 w-6" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const { canRender3D, isMobile } = useSceneCapabilities();
  const shouldReduceMotion = useReducedMotion();

  const enterInitial = shouldReduceMotion
    ? { opacity: 1, y: 0 }
    : { opacity: 0, y: 16 };
  const enterAnimate = { opacity: 1, y: 0 };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-indigo-50/40 text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-lg font-bold tracking-tight text-slate-900">
                Eventify
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                College Event Management System
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/verify-certificate"
              className="hidden rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
            >
              Verify Certificate
            </Link>
            <Link
              to="/login"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:text-sm"
            >
              Sign In
            </Link>
            <Link
              to="/login?mode=register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:text-sm"
            >
              Sign Up
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Interactive 3D Hero Section */}
      <main className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 lg:pt-14">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <motion.div
            initial={enterInitial}
            animate={enterAnimate}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6 lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/90 px-3.5 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Next-Gen Campus Event Platform
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
              Run College Events with{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                Verified Precision
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              One unified platform for solo and team registrations, Indian college
              directory verification, cryptographic QR passes, real-time gate scanning,
              and tamper-proof PDF certificates.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login?mode=register"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md"
              >
                Create Student Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Sign In to Portal
              </Link>
              <Link
                to="/verify-certificate"
                className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-semibold text-indigo-600 hover:underline sm:hidden"
              >
                Verify a Certificate →
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-slate-200/80 pt-5">
              <div>
                <p className="text-lg font-bold text-slate-900 sm:text-xl">
                  71,600+
                </p>
                <p className="text-[11px] text-slate-500 sm:text-xs">
                  AISHE Institutions
                </p>
              </div>
              <div>
                <p className="text-lg font-bold text-indigo-600 sm:text-xl">
                  256-Bit
                </p>
                <p className="text-[11px] text-slate-500 sm:text-xs">
                  QR Entry Tokens
                </p>
              </div>
              <div>
                <p className="text-lg font-bold text-emerald-600 sm:text-xl">
                  100%
                </p>
                <p className="text-[11px] text-slate-500 sm:text-xs">
                  Verified Certificates
                </p>
              </div>
            </div>
          </motion.div>

          {/* 3D Canvas Container with Interactive Parallax */}
          <motion.div
            initial={enterInitial}
            animate={enterAnimate}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="relative h-[320px] w-full overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/80 shadow-lg sm:h-[410px]">
              <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-indigo-400/15 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-violet-400/15 blur-3xl" />

              {canRender3D ? (
                <SceneErrorBoundary fallback={<HeroStaticFallback />}>
                  <Suspense fallback={<HeroStaticFallback />}>
                    <HeroEventScene isMobile={isMobile} />
                  </Suspense>
                </SceneErrorBoundary>
              ) : (
                <HeroStaticFallback />
              )}

              <div className="pointer-events-none absolute right-4 bottom-3 left-4 flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 shadow-2xs backdrop-blur-xs">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Official Campus Pass Architecture
                </span>
                {canRender3D && (
                  <span className="hidden rounded-full bg-white/85 px-2.5 py-1 shadow-2xs backdrop-blur-xs sm:inline">
                    Move cursor for 3D depth
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Highlights Grid */}
        <section className="mt-16 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.div
                key={item.title}
                initial={
                  shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }
                }
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-md"
              >
                <div
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${item.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-3.5 text-base font-bold text-slate-900">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </motion.div>
            );
          })}
        </section>

        {/* Quick Verification Strip */}
        <section className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Built for Students, Organizers &amp; College Administrators
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">
                Switch seamlessly between solo passes, team collaboration, live scanner check-ins, and verified credentials.
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Open Workspace
          </Link>
        </section>
      </main>
    </div>
  );
}
