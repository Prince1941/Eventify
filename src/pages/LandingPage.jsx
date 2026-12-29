import {
  ArrowRight,
  Award,
  CalendarDays,
  Compass,
  Loader2,
  Moon,
  QrCode,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
  Users,
} from 'lucide-react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { lazy, Suspense, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import SceneErrorBoundary from '../components/three/SceneBoundary';
import { useSceneCapabilities } from '../components/three/useSceneCapabilities';

const HeroEventScene = lazy(() =>
  import('../components/three/HeroEventScene')
);

const HIGHLIGHTS = [
  {
    icon: Compass,
    title: 'Discover Campus Events',
    description:
      'Filter technical hackathons, cultural fests, workshops, and sports tournaments in one organized hub.',
  },
  {
    icon: QrCode,
    title: 'Instant QR Event Passes',
    description:
      'Receive verified digital tickets for individual and team registrations with rapid check-in scanning.',
  },
  {
    icon: Users,
    title: 'Smart Team Collaboration',
    description:
      'Build squads for hackathons, manage member roles, and coordinate registrations without friction.',
  },
  {
    icon: Award,
    title: 'Verified Certificates',
    description:
      'Unlock attendance-backed PDF certificates with public QR verification after every completed event.',
  },
];

function StaticHeroFallback({ darkMode }) {
  return (
    <div
      className={`relative mx-auto w-full max-w-sm rounded-3xl border p-6 shadow-2xl backdrop-blur-xl transition-colors ${
        darkMode
          ? 'border-indigo-400/25 bg-slate-900/75 text-white'
          : 'border-indigo-200/80 bg-white/85 text-slate-900'
      }`}
    >
      <div className="rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-blue-600 p-5 text-white shadow-lg">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-xs">
            <Ticket className="h-3.5 w-3.5" />
            Digital Event Pass
          </span>
          <span className="text-[11px] font-semibold tracking-wider text-indigo-100 uppercase">
            Verified
          </span>
        </div>

        <h3 className="mt-4 text-lg font-bold tracking-tight">
          Campus Tech &amp; Innovation Summit
        </h3>
        <p className="mt-1 text-xs text-indigo-100">
          Main Auditorium • Seamless QR Check-In
        </p>

        <div className="mt-5 flex items-center justify-between rounded-xl bg-white/12 px-3.5 py-2.5 backdrop-blur-xs">
          <div className="text-xs">
            <p className="text-[10px] tracking-wide text-indigo-200 uppercase">
              Entry Mode
            </p>
            <p className="font-semibold">Individual &amp; Team</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-indigo-700 shadow-xs">
            <QrCode className="h-6 w-6" />
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 text-left">
        <div
          className={`rounded-xl border p-3 ${
            darkMode
              ? 'border-slate-800 bg-slate-950/60'
              : 'border-slate-200/80 bg-slate-50/90'
          }`}
        >
          <p className="text-[11px] font-medium text-indigo-500">Passes</p>
          <p className="mt-0.5 text-xs font-semibold">Cryptographic QR</p>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            darkMode
              ? 'border-slate-800 bg-slate-950/60'
              : 'border-slate-200/80 bg-slate-50/90'
          }`}
        >
          <p className="text-[11px] font-medium text-violet-500">
            Certificates
          </p>
          <p className="mt-0.5 text-xs font-semibold">Attendance Verified</p>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const { canRender3D, isCompactViewport, isMobile } = useSceneCapabilities();
  const shouldReduceMotion = useReducedMotion();
  const heroContainerRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroContainerRef,
    offset: ['start start', 'end start'],
  });
  const enableParallax = !shouldReduceMotion && !isMobile;
  const backdropParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    enableParallax ? [0, 48] : [0, 0]
  );
  const stageParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    enableParallax ? [0, -34] : [0, 0]
  );
  const copyParallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    enableParallax ? [0, -14] : [0, 0]
  );

  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  return (
    <div
      ref={heroContainerRef}
      className={`relative min-h-screen overflow-x-hidden transition-colors duration-300 ${
        darkMode
          ? 'bg-slate-950 text-slate-100'
          : 'bg-gradient-to-br from-slate-50 via-indigo-50/35 to-violet-50/45 text-slate-900'
      }`}
    >
      {/* Subtle purple/blue ambient gradient glows with gentle scroll parallax */}
      <motion.div
        aria-hidden="true"
        style={{ y: backdropParallaxY }}
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className={`absolute -top-36 -left-32 h-96 w-96 rounded-full blur-3xl ${
            darkMode ? 'bg-indigo-600/20' : 'bg-indigo-300/35'
          }`}
        />
        <div
          className={`absolute top-1/4 -right-28 h-[26rem] w-[26rem] rounded-full blur-3xl ${
            darkMode ? 'bg-violet-600/20' : 'bg-violet-300/30'
          }`}
        />
        <div
          className={`absolute -bottom-32 left-1/3 h-80 w-80 rounded-full blur-3xl ${
            darkMode ? 'bg-blue-600/15' : 'bg-blue-200/35'
          }`}
        />
      </motion.div>

      {/* Top Glass Navigation */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-xl transition-colors ${
          darkMode
            ? 'border-slate-800/80 bg-slate-950/75'
            : 'border-slate-200/80 bg-white/75'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight">
                Eventify
              </span>
              <span
                className={`block text-[11px] font-medium ${
                  darkMode ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                College Event Management
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/events"
              className={`hidden rounded-xl px-3 py-2 text-sm font-medium transition sm:inline-flex ${
                darkMode
                  ? 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Explore Events
            </Link>
            <Link
              to="/verify-certificate"
              className={`hidden rounded-xl px-3 py-2 text-sm font-medium transition md:inline-flex ${
                darkMode
                  ? 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Verify Certificate
            </Link>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={
                darkMode ? 'Switch to light theme' : 'Switch to dark theme'
              }
              title={
                darkMode ? 'Switch to light theme' : 'Switch to dark theme'
              }
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                darkMode
                  ? 'border-slate-700 bg-slate-900/90 text-amber-300 hover:bg-slate-800'
                  : 'border-slate-200 bg-white/90 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {darkMode ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-500 hover:to-violet-500"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Main 3D Hero Section */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-10 pb-20 sm:px-6 sm:pt-14 lg:px-8">
        <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Hero Copy & CTAs */}
          <motion.div
            style={{ y: copyParallaxY }}
            className="space-y-6 lg:col-span-6"
          >
            <div
              className={`animate-fade-up-1 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md ${
                darkMode
                  ? 'border-indigo-400/30 bg-indigo-950/60 text-indigo-300'
                  : 'border-indigo-200 bg-white/80 text-indigo-700 shadow-2xs'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Smart Campus Events, QR Passes &amp; Certificates
            </div>

            <h1 className="animate-fade-up-2 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Discover. Participate.{' '}
              <span
                className={`bg-gradient-to-r bg-clip-text text-transparent ${
                  darkMode
                    ? 'from-indigo-400 via-violet-400 to-sky-400'
                    : 'from-indigo-600 via-violet-600 to-blue-500'
                }`}
              >
                Celebrate.
              </span>
            </h1>

            <p
              className={`animate-fade-up-3 max-w-xl text-base leading-relaxed sm:text-lg ${
                darkMode ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              Eventify brings every college hackathon, workshop, cultural fest,
              and tournament into one seamless platform. Discover upcoming
              events, form teams, unlock QR event passes, and collect verified
              certificates from one dashboard.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="animate-fade-up-3 flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                to="/events"
                className="btn-interactive inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:from-indigo-500 hover:to-violet-500"
              >
                Explore Events
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to="/login"
                className={`btn-interactive inline-flex items-center gap-2 rounded-xl border px-6 py-3.5 text-sm font-semibold backdrop-blur-md ${
                  darkMode
                    ? 'border-slate-700 bg-slate-900/75 text-slate-100 hover:border-indigo-400/60 hover:bg-slate-800/80'
                    : 'border-slate-200 bg-white/85 text-slate-800 shadow-xs hover:border-indigo-300 hover:bg-white'
                }`}
              >
                Get Started
              </Link>
            </div>

            {/* Trust / Quick Info Row */}
            <div
              className={`animate-fade-up-3 flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium ${
                darkMode ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                Role-Protected Student &amp; Admin Portals
              </span>
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="h-4 w-4 text-indigo-500" />
                Cryptographic QR Attendance &amp; Certificates
              </span>
            </div>
          </motion.div>

          {/* Right Interactive 3D Stage */}
          <motion.div
            style={{ y: stageParallaxY }}
            className="lg:col-span-6"
          >
            <div
              className={`relative flex h-[340px] w-full items-center justify-center overflow-hidden rounded-3xl border backdrop-blur-xl transition-colors sm:h-[430px] lg:h-[480px] ${
                darkMode
                  ? 'border-indigo-400/20 bg-gradient-to-br from-slate-900/75 via-indigo-950/45 to-slate-900/80 shadow-2xl shadow-indigo-950/50'
                  : 'border-white/80 bg-gradient-to-br from-white/75 via-indigo-50/60 to-violet-100/50 shadow-xl shadow-indigo-200/40'
              }`}
            >
              {canRender3D ? (
                <SceneErrorBoundary
                  fallback={<StaticHeroFallback darkMode={darkMode} />}
                >
                  <Suspense
                    fallback={
                      <div className="flex flex-col items-center gap-2 text-xs font-medium text-indigo-500">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Loading interactive 3D stage...
                      </div>
                    }
                  >
                    <HeroEventScene
                      darkMode={darkMode}
                      compact={isCompactViewport}
                    />
                  </Suspense>
                </SceneErrorBoundary>
              ) : (
                <div className="px-5">
                  <StaticHeroFallback darkMode={darkMode} />
                </div>
              )}

              {/* Subtle Interactive Cue Pill */}
              <div
                className={`pointer-events-none absolute right-4 bottom-4 left-4 flex items-center justify-between rounded-2xl border px-4 py-2.5 text-xs backdrop-blur-md ${
                  darkMode
                    ? 'border-slate-700/70 bg-slate-950/70 text-slate-300'
                    : 'border-white/90 bg-white/80 text-slate-600 shadow-xs'
                }`}
              >
                <span className="font-medium">
                  {canRender3D
                    ? 'Move your cursor to tilt the 3D event pass & calendar'
                    : 'Fast-mode campus event preview'}
                </span>
                <span className="hidden font-semibold text-indigo-500 sm:inline">
                  Eventify 3D
                </span>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Feature Highlights Section */}
        <section className="mt-16 sm:mt-20">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`card-elevated rounded-2xl border p-5 backdrop-blur-md ${
                    darkMode
                      ? 'border-slate-800 bg-slate-900/65 hover:border-indigo-500/40'
                      : 'border-slate-200/80 bg-white/80 shadow-xs hover:border-indigo-200'
                  }`}
                >
                  <div
                    className={`mb-3.5 inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                      darkMode
                        ? 'bg-indigo-500/15 text-indigo-300'
                        : 'bg-indigo-50 text-indigo-600'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-sm font-bold tracking-tight">
                    {item.title}
                  </h2>
                  <p
                    className={`mt-1.5 text-xs leading-relaxed ${
                      darkMode ? 'text-slate-400' : 'text-slate-600'
                    }`}
                  >
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
