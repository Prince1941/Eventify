import {
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  Heart,
  Loader2,
  MapPin,
  QrCode,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  Trophy,
  Wand2,
  X,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AnimatedBadgeEmblem from '../components/AnimatedBadgeEmblem';
import DigitalEventPassCard from '../components/DigitalEventPassCard';
import EventCard from '../components/EventCard';
import EventPassModal from '../components/EventPassModal';
import FeaturedEventsCarousel from '../components/FeaturedEventsCarousel';
import RegistrationModal from '../components/RegistrationModal';
import SmartCollegeSelector from '../components/SmartCollegeSelector';
import StatsCard from '../components/StatsCard';
import StudentInterestsModal from '../components/StudentInterestsModal';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  cancelStudentRegistration,
  getAllEvents,
  getAvailableSeats,
  getMyBadgesOverview,
  getMyPasses,
  getMyRecommendations,
  getMyRegistrations,
  toggleEventWishlist,
  trackRecommendationClick,
} from '../services/eventService';

export default function StudentDashboard() {
  const { user, updateProfile, refreshProfile } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [passes, setPasses] = useState([]);
  const [badgesOverview, setBadgesOverview] = useState({
    earned: [],
    locked: [],
    metrics: {},
  });
  const [recData, setRecData] = useState({
    engine: 'rule_based',
    recommendations: [],
  });
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [registerModalEvent, setRegisterModalEvent] = useState(null);
  const [selectedPass, setSelectedPass] = useState(null);
  const [interestsModalOpen, setInterestsModalOpen] = useState(false);
  const [collegeModalOpen, setCollegeModalOpen] = useState(false);
  const [collegeSelection, setCollegeSelection] = useState({
    state: user?.state || '',
    city: user?.city || '',
    collegeSelectionType: '',
    collegeId: null,
    collegeSubmissionId: null,
    collegeName: '',
    customCollegeName: '',
  });
  const [savingCollege, setSavingCollege] = useState(false);
  const [toast, setToast] = useState(null);

  const loadRecommendations = useCallback(async (forceRefresh = false) => {
    setLoadingRecs(true);
    try {
      const data = await getMyRecommendations({
        refresh: forceRefresh ? 'true' : 'false',
        limit: 4,
      });
      if (data) {
        setRecData(data);
      }
    } catch {
      // Keep dashboard functional if recommendations fail
    } finally {
      setLoadingRecs(false);
    }
  }, []);

  const refreshData = useCallback(async () => {
    try {
      setLoadError('');
      const [eventsList, myRegs, myPasses, myBadges] = await Promise.all([
        getAllEvents(),
        getMyRegistrations(false),
        getMyPasses().catch(() => []),
        getMyBadgesOverview().catch(() => null),
        refreshProfile().catch(() => null),
      ]);
      setEvents(eventsList);
      setRegistrations(myRegs);
      setPasses(Array.isArray(myPasses) ? myPasses : []);
      if (myBadges) {
        setBadgesOverview({
          earned: Array.isArray(myBadges.earned) ? myBadges.earned : [],
          locked: Array.isArray(myBadges.locked) ? myBadges.locked : [],
          metrics: myBadges.metrics || {},
        });
      }
      loadRecommendations(false);
    } catch (err) {
      setLoadError(err.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [loadRecommendations, refreshProfile]);

  async function handleSaveCollegeSelection(e) {
    e.preventDefault();
    if (!collegeSelection.state || !collegeSelection.city) {
      setToast({
        type: 'error',
        title: 'Incomplete Selection',
        message: 'Please select your State and City.',
      });
      return;
    }
    if (
      !collegeSelection.collegeId &&
      (!collegeSelection.customCollegeName ||
        collegeSelection.customCollegeName.trim().length < 3)
    ) {
      setToast({
        type: 'error',
        title: 'College Required',
        message: 'Select a directory college or enter your college name.',
      });
      return;
    }

    setSavingCollege(true);
    try {
      const res = await updateProfile({
        state: collegeSelection.state,
        city: collegeSelection.city,
        collegeSelectionType:
          collegeSelection.collegeSelectionType ||
          (collegeSelection.collegeId ? 'verified_directory' : 'custom_pending'),
        collegeId: collegeSelection.collegeId || undefined,
        collegeSubmissionId: collegeSelection.collegeSubmissionId || undefined,
        customCollegeName:
          collegeSelection.collegeSelectionType === 'custom_pending'
            ? collegeSelection.customCollegeName
            : undefined,
      });

      if (res.success) {
        setCollegeModalOpen(false);
        setToast({
          type: 'success',
          title: 'College Updated',
          message:
            res.user?.collegeVerificationStatus === 'verified'
              ? 'Your verified college profile has been linked.'
              : 'Your custom college was submitted for administrator verification.',
        });
      } else {
        setToast({
          type: 'error',
          title: 'Update Failed',
          message: res.message,
        });
      }
    } finally {
      setSavingCollege(false);
    }
  }

  async function handleSaveInterests(payload) {
    const res = await updateProfile(payload);
    if (res.success) {
      setInterestsModalOpen(false);
      await loadRecommendations(true);
      setToast({
        type: 'success',
        title: 'Interests Updated',
        message: 'Personalized event recommendations refreshed.',
      });
    } else {
      setToast({
        type: 'error',
        title: 'Update Failed',
        message: res.message,
      });
    }
  }

  async function handleToggleWishlist(eventId) {
    try {
      const res = await toggleEventWishlist(eventId);
      setRecData((prev) => ({
        ...prev,
        recommendations: (prev.recommendations || []).map((item) =>
          item.eventId === eventId ? { ...item, isSaved: res.saved } : item
        ),
      }));
      await refreshProfile();
      setToast({
        type: 'info',
        title: res.saved ? 'Saved to Wishlist' : 'Removed from Wishlist',
        message: res.saved
          ? 'Your preferences were updated with this saved event.'
          : 'Event removed from your wishlist.',
      });
    } catch {
      // Ignore error
    }
  }

  useEffect(() => {
    const id = setTimeout(refreshData, 0);
    return () => clearTimeout(id);
  }, [refreshData]);

  const registrationsByEventId = useMemo(
    () => new Map(registrations.map((reg) => [reg.eventId, reg])),
    [registrations]
  );

  const totalAvailableSeats = events.reduce(
    (sum, evt) => sum + getAvailableSeats(evt),
    0
  );

  async function handleCancel(event) {
    const activeReg = registrationsByEventId.get(event.id);
    if (!activeReg) return;

    const result = await cancelStudentRegistration(activeReg.id);
    if (result.success) {
      await refreshData();
      setToast({
        type: 'info',
        title: 'Registration Cancelled',
        message: `Cancelled registration for "${event.title}".`,
      });
    } else {
      setToast({
        type: 'error',
        title: 'Cancellation Failed',
        message: result.message,
      });
    }
  }

  return (
    <div className="space-y-8">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-2xl border border-indigo-100/90 bg-gradient-to-br from-white via-indigo-50/40 to-violet-50/50 p-5 shadow-xs sm:p-6"
      >
        <div
          aria-hidden="true"
          className="animate-float-subtle pointer-events-none absolute -top-10 right-16 hidden h-28 w-28 rounded-full bg-indigo-200/35 blur-2xl sm:block"
        />
        <div
          aria-hidden="true"
          className="animate-float-subtle pointer-events-none absolute -bottom-12 right-44 hidden h-24 w-24 rounded-full bg-violet-200/35 blur-2xl sm:block"
        />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-indigo-200/70 bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 backdrop-blur-xs">
              <Sparkles className="h-3 w-3 text-indigo-600" />
              Student Campus Hub
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome back, {user.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {user.department} {user.year ? `• ${user.year}` : ''} — Explore and
              register for upcoming college events.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/assistant"
              className="inline-flex items-center gap-2 self-start rounded-xl border border-indigo-200 bg-white/90 px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-50"
            >
              Ask Eventify Assistant
            </Link>
            <Link
              to="/events"
              className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700"
            >
              <Sparkles className="h-4 w-4" />
              Browse All Events
            </Link>
          </div>
        </div>
      </motion.div>

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {/* College Verification Profile Card */}
      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              user.collegeVerificationStatus === 'verified'
                ? 'bg-emerald-50 text-emerald-600'
                : user.collegeVerificationStatus === 'rejected'
                  ? 'bg-red-50 text-red-600'
                  : user.collegeVerificationStatus === 'pending'
                    ? 'bg-amber-50 text-amber-600'
                    : 'bg-indigo-50 text-indigo-600'
            }`}
          >
            <Building2 className="h-5 w-5" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
                {user.collegeName || user.college || 'College Not Selected'}
              </h2>

              {user.collegeVerificationStatus === 'verified' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified
                </span>
              )}

              {user.collegeVerificationStatus === 'pending' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                  <Clock className="h-3.5 w-3.5" />
                  College verification pending
                </span>
              )}

              {user.collegeVerificationStatus === 'rejected' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  College not verified
                </span>
              )}
            </div>

            <p className="mt-1 text-xs text-slate-500">
              {user.city && user.state
                ? `${user.city}, ${user.state}`
                : 'Select your state, city, and college from the official India directory.'}
            </p>

            {user.collegeVerificationStatus === 'rejected' &&
              user.collegeRejectionReason && (
                <p className="mt-1.5 text-xs font-medium text-red-600">
                  Reason: {user.collegeRejectionReason}
                </p>
              )}
          </div>
        </div>

        {(user.collegeVerificationStatus === 'rejected' ||
          user.collegeVerificationStatus === 'pending' ||
          !user.collegeVerificationStatus) && (
          <button
            type="button"
            onClick={() => {
              setCollegeSelection({
                state: user.state || '',
                city: user.city || '',
                collegeSelectionType: '',
                collegeId: null,
                collegeSubmissionId: null,
                collegeName: '',
                customCollegeName: '',
              });
              setCollegeModalOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 sm:self-center"
          >
            <Building2 className="h-3.5 w-3.5" />
            {user.collegeVerificationStatus === 'rejected'
              ? 'Select or Resubmit College'
              : user.collegeVerificationStatus === 'pending'
                ? 'Switch to Listed College'
                : 'Select / Verify College'}
          </button>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          title="Total Campus Events"
          value={events.length}
          subtitle="Scheduled this semester"
          icon={CalendarDays}
          variant="indigo"
          badge="Active"
        />
        <StatsCard
          title="My Active Passes"
          value={registrations.length}
          subtitle="Pending & approved registrations"
          icon={ClipboardCheck}
          variant="emerald"
        />
        <StatsCard
          title="Open Spots Remaining"
          value={totalAvailableSeats}
          subtitle="Across all campus events"
          icon={Ticket}
          variant="amber"
        />
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          to="/student/leaderboard"
          className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
        >
          <p className="text-xs font-semibold text-indigo-600">Engagement</p>
          <p className="mt-1 text-base font-bold text-slate-900">
            Student Leaderboard →
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            View campus rankings, points history &amp; privacy settings.
          </p>
        </Link>
        <Link
          to="/student/badges"
          className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
        >
          <p className="text-xs font-semibold text-amber-600">Milestones</p>
          <p className="mt-1 text-base font-bold text-slate-900">
            Achievement Badges →
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Inspect earned badges and locked unlock requirements.
          </p>
        </Link>
        <Link
          to="/student/volunteers"
          className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
        >
          <p className="text-xs font-semibold text-emerald-600">Campus Service</p>
          <p className="mt-1 text-base font-bold text-slate-900">
            Volunteer Portal →
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Apply for roles, manage shifts, hours &amp; volunteer certificates.
          </p>
        </Link>
      </section>

      {/* Achievement Milestones — 3D animated badge emblems */}
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.3 }}
        className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Achievement Milestones
              </h2>
              <p className="text-xs text-slate-500">
                {badgesOverview.earned.length} unlocked •{' '}
                {badgesOverview.locked.length} upcoming milestones
                {badgesOverview.metrics?.points
                  ? ` • ${badgesOverview.metrics.points} pts`
                  : ''}
              </p>
            </div>
          </div>
          <Link
            to="/student/badges"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            View All Badges →
          </Link>
        </div>

        {badgesOverview.earned.length === 0 &&
        badgesOverview.locked.length === 0 ? (
          <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4">
            <div className="flex items-center gap-3">
              <Award className="h-5 w-5 text-indigo-500" />
              <p className="text-xs text-slate-600">
                Attend events and volunteer to unlock tactile 3D achievement
                badges on your campus profile.
              </p>
            </div>
            <Link
              to="/student/badges"
              className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline"
            >
              Explore Badges
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ...badgesOverview.earned.map((b) => ({ ...b, unlocked: true })),
              ...badgesOverview.locked.map((b) => ({ ...b, unlocked: false })),
            ]
              .slice(0, 4)
              .map((badge, idx) => (
                <motion.div
                  key={badge.id || badge._id || badge.slug || idx}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: shouldReduceMotion ? 0 : idx * 0.05,
                  }}
                  className={`group flex items-center gap-3 rounded-xl border p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                    badge.unlocked
                      ? 'border-indigo-200/80 bg-gradient-to-br from-white to-indigo-50/40'
                      : 'border-slate-200/80 bg-slate-50/70'
                  }`}
                >
                  <AnimatedBadgeEmblem
                    category={badge.category}
                    unlocked={badge.unlocked}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {badge.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {badge.unlocked
                        ? badge.reason || 'Unlocked milestone'
                        : badge.criteriaType && badge.criteriaType !== 'manual'
                          ? `${Math.min(badge.currentProgress || 0, badge.threshold || 1)}/${badge.threshold || 1} progress`
                          : badge.requirementText || 'Admin awarded'}
                    </p>
                  </div>
                </motion.div>
              ))}
          </div>
        )}
      </motion.section>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              Recommended for You
            </h2>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
              {recData.engine === 'llm' ? 'AI Ranked' : 'Smart Match'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInterestsModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Update Interests
            </button>
            <button
              type="button"
              disabled={loadingRecs}
              onClick={() => loadRecommendations(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              title="Refresh Recommendations"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingRecs ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
        </div>

        {loadingRecs && recData.recommendations?.length === 0 ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
            Personalizing event recommendations...
          </div>
        ) : !recData.recommendations || recData.recommendations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            No additional upcoming events match right now — you are already registered for upcoming open events, or try updating your interests.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {recData.recommendations.map((rec) => {
              const evt = rec.event;
              return (
                <div
                  key={rec.eventId}
                  className="flex flex-col justify-between rounded-2xl border border-indigo-100 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
                        {evt.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleWishlist(rec.eventId)}
                        aria-label={
                          rec.isSaved ? 'Remove from wishlist' : 'Save event'
                        }
                        className={`rounded-lg p-1.5 transition ${
                          rec.isSaved
                            ? 'bg-rose-50 text-rose-600'
                            : 'text-slate-400 hover:bg-slate-100 hover:text-rose-500'
                        }`}
                      >
                        <Heart
                          className={`h-4 w-4 ${rec.isSaved ? 'fill-rose-500' : ''}`}
                        />
                      </button>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">
                      {evt.title}
                    </h3>

                    <div className="rounded-xl bg-indigo-50/60 px-3 py-2 text-xs text-indigo-900">
                      <span className="font-semibold">Why recommended:</span>{' '}
                      {rec.reason}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                        {evt.date}
                      </span>
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                        <span className="truncate">{evt.venue}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-amber-500" />
                        Deadline: {evt.registrationDeadline || evt.date}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                        <Ticket className="h-3.5 w-3.5" />
                        {evt.availableSeats} seat(s) left
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                    <Link
                      to={`/events/${evt.id}`}
                      onClick={() =>
                        trackRecommendationClick(evt.id).catch(() => {})
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        trackRecommendationClick(evt.id).catch(() => {});
                        setRegisterModalEvent(evt);
                      }}
                      className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:from-indigo-700 hover:to-violet-700"
                    >
                      Register Now
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-semibold text-slate-900">
              My Event Passes
            </h2>
          </div>
          <Link
            to="/student/passes"
            className="text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
          >
            Open All Passes ({passes.length})
          </Link>
        </div>

        {passes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            No active event passes yet. Passes become available automatically after an Admin approves your registration.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {passes.slice(0, 2).map((pass) => (
              <DigitalEventPassCard
                key={pass.id}
                pass={pass}
                compact
                onOpenModal={setSelectedPass}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            Featured Upcoming Events
          </h2>
          <Link
            to="/student/registrations"
            className="text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
          >
            View My Registrations
          </Link>
        </div>

        {!loading && events.length > 0 && (
          <FeaturedEventsCarousel
            events={events}
            registrationsByEventId={registrationsByEventId}
            userRole={user?.role}
            onRegisterClick={(evt) => setRegisterModalEvent(evt)}
          />
        )}

        {loading ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
            Loading dashboard...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {events.slice(0, 4).map((event) => {
              const activeReg = registrationsByEventId.get(event.id);
              return (
                <EventCard
                  key={event.id}
                  event={event}
                  isRegistered={Boolean(activeReg)}
                  registrationStatus={activeReg?.status}
                  onRegisterClick={(evt) => setRegisterModalEvent(evt)}
                  onCancelClick={handleCancel}
                />
              );
            })}
          </div>
        )}
      </section>

      <RegistrationModal
        isOpen={Boolean(registerModalEvent)}
        event={registerModalEvent}
        user={user}
        onClose={() => setRegisterModalEvent(null)}
        onSuccess={async (registration) => {
          await refreshData();
          setToast({
            type: 'success',
            title: 'Registration Confirmed',
            message: `ID ${registration.id} submitted (${registration.participantCount} participant${registration.participantCount > 1 ? 's' : ''}).`,
          });
        }}
      />

      <EventPassModal
        pass={selectedPass}
        onClose={() => setSelectedPass(null)}
      />

      <StudentInterestsModal
        key={user?.email || 'student-interests'}
        isOpen={interestsModalOpen}
        user={user}
        onClose={() => setInterestsModalOpen(false)}
        onSave={handleSaveInterests}
      />

      {collegeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="update-college-modal-title"
        >
          <form
            onSubmit={handleSaveCollegeSelection}
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-4">
              <div>
                <h2
                  id="update-college-modal-title"
                  className="text-base font-bold text-slate-900"
                >
                  Update Your College
                </h2>
                <p className="text-xs text-slate-500">
                  Choose a verified institution or submit corrected details for admin review.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCollegeModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <SmartCollegeSelector
                value={collegeSelection}
                onChange={setCollegeSelection}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setCollegeModalOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCollege}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {savingCollege ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save College
              </button>
            </div>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
