import {
  Activity,
  BellRing,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Database,
  Loader2,
  PlusCircle,
  User,
  Users,
  XCircle,
} from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AdminSectionNav from '../components/AdminSectionNav';
import StatsCard from '../components/StatsCard';
import {
  SceneErrorBoundary,
  useSceneCapabilities,
} from '../components/three/SceneBoundary';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import { adminListCollegeSubmissions } from '../services/collegeService';
import {
  getAllEvents,
  getAllParticipantsFromRegistration,
  getAllRegistrationsAdmin,
  getRecommendationAnalytics,
  isActiveRegistrationStatus,
  migrateLegacyLocalStorage,
} from '../services/eventService';
import {
  getLegacyStorageData,
  hasUnmigratedLegacyData,
  markLegacyMigrated,
} from '../services/storage';

const DIST_COLORS = ['#4f46e5', '#7c3aed', '#2563eb', '#10b981', '#f59e0b'];

const AdminCapacityScene = lazy(() =>
  import('../components/three/AdminCapacityScene')
);

const TOOLTIP_STYLE = {
  borderRadius: '12px',
  border: '1px solid #e2e8f0',
  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.08)',
  fontSize: '12px',
};

export default function AdminDashboard() {
  const { user } = useAuth();
  const shouldReduceMotion = useReducedMotion();
  const { canRender3D, isMobile } = useSceneCapabilities();
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [recAnalytics, setRecAnalytics] = useState(null);
  const [pendingCollegeSubmissions, setPendingCollegeSubmissions] = useState([]);
  const [pendingCollegeCount, setPendingCollegeCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showLegacyBanner, setShowLegacyBanner] = useState(() =>
    hasUnmigratedLegacyData()
  );
  const [migrating, setMigrating] = useState(false);
  const [toast, setToast] = useState(null);

  const loadDashboardData = useCallback(async () => {
    try {
      setLoadError('');
      const [eventsList, regsList, recStats, pendingCols] = await Promise.all([
        getAllEvents(),
        getAllRegistrationsAdmin(),
        getRecommendationAnalytics().catch(() => null),
        adminListCollegeSubmissions({ status: 'pending', limit: 5 }).catch(
          () => ({ items: [], pagination: { total: 0 } })
        ),
      ]);
      setEvents(eventsList);
      setRegistrations(regsList);
      setRecAnalytics(recStats);
      setPendingCollegeSubmissions(
        Array.isArray(pendingCols?.items) ? pendingCols.items : []
      );
      setPendingCollegeCount(
        Number(pendingCols?.pagination?.total) ||
          (pendingCols?.items?.length || 0)
      );
    } catch (err) {
      setLoadError(err.message || 'Unable to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadDashboardData, 0);
    return () => clearTimeout(id);
  }, [loadDashboardData]);

  async function handleMigrateLegacyData() {
    if (migrating) return;
    setMigrating(true);
    try {
      const legacyPayload = getLegacyStorageData();
      const result = await migrateLegacyLocalStorage(legacyPayload);
      if (result.success) {
        markLegacyMigrated();
        setShowLegacyBanner(false);
        await loadDashboardData();
        const s = result.summary || {};
        setToast({
          type: 'success',
          title: 'Local Data Migrated to MongoDB',
          message: `Imported ${s.importedEvents || 0} event(s) and ${s.importedRegistrations || 0} registration(s) safely.`,
        });
      } else {
        setToast({
          type: 'error',
          title: 'Migration Failed',
          message: result.message,
        });
      }
    } finally {
      setMigrating(false);
    }
  }

  const eventsById = useMemo(
    () => new Map(events.map((evt) => [evt.id, evt])),
    [events]
  );

  // Statistics computed directly from real registration records
  const totalRegistrations = registrations.length;
  const activeRegistrations = useMemo(
    () => registrations.filter((r) => isActiveRegistrationStatus(r.status)),
    [registrations]
  );
  const individualRegistrations = useMemo(
    () =>
      activeRegistrations.filter((r) => r.registrationType === 'individual'),
    [activeRegistrations]
  );
  const teamRegistrations = useMemo(
    () => activeRegistrations.filter((r) => r.registrationType === 'team'),
    [activeRegistrations]
  );
  const totalParticipants = useMemo(
    () =>
      activeRegistrations.reduce(
        (sum, r) => sum + (Number(r.participantCount) || 1),
        0
      ),
    [activeRegistrations]
  );
  const totalEventCapacity = useMemo(
    () =>
      events.reduce(
        (sum, evt) => sum + Math.max(0, Number(evt.capacity) || 0),
        0
      ),
    [events]
  );
  const capacityRatio = useMemo(
    () =>
      totalEventCapacity > 0
        ? Math.min(1, totalParticipants / totalEventCapacity)
        : 0,
    [totalEventCapacity, totalParticipants]
  );
  const capacityPercent = Math.round(capacityRatio * 100);
  const totalTeams = teamRegistrations.length;
  const pendingRegistrations = registrations.filter(
    (r) => r.status === 'pending'
  ).length;
  const approvedRegistrations = registrations.filter(
    (r) => r.status === 'approved'
  ).length;
  const rejectedRegistrations = registrations.filter(
    (r) => r.status === 'rejected'
  ).length;

  // Chart 1: Individual vs Team Registration Distribution
  const typeDistribution = useMemo(
    () =>
      [
        { name: 'Individual', value: individualRegistrations.length },
        { name: 'Team', value: teamRegistrations.length },
      ].filter((d) => d.value > 0),
    [individualRegistrations.length, teamRegistrations.length]
  );

  // Collect all active participants (leader + members + individual) for Dept & Year charts
  const allActiveParticipants = useMemo(
    () =>
      activeRegistrations.flatMap((reg) =>
        getAllParticipantsFromRegistration(reg)
      ),
    [activeRegistrations]
  );

  // Chart 2: Department-wise Participant Distribution
  const departmentDistribution = useMemo(() => {
    const map = new Map();
    allActiveParticipants.forEach((p) => {
      const dept = p.department || 'Unspecified';
      const short =
        dept.length > 18 ? `${dept.slice(0, 18)}…` : dept;
      map.set(short, (map.get(short) || 0) + 1);
    });
    return Array.from(map.entries()).map(([department, participants]) => ({
      department,
      participants,
    }));
  }, [allActiveParticipants]);

  // Chart 3: Year-wise Participant Distribution
  const yearDistribution = useMemo(() => {
    const map = new Map();
    allActiveParticipants.forEach((p) => {
      const yr = p.academicYear || 'Unspecified';
      map.set(yr, (map.get(yr) || 0) + 1);
    });
    return Array.from(map.entries()).map(([year, participants]) => ({
      year,
      participants,
    }));
  }, [allActiveParticipants]);

  // Chart 4: Event-wise Registration Distribution
  const eventDistribution = useMemo(() => {
    const countsByEvent = new Map();
    activeRegistrations.forEach((reg) => {
      const curr = countsByEvent.get(reg.eventId) || {
        records: 0,
        participants: 0,
      };
      curr.records += 1;
      curr.participants += Number(reg.participantCount) || 1;
      countsByEvent.set(reg.eventId, curr);
    });

    return events.map((evt) => {
      const stats = countsByEvent.get(evt.id) || {
        records: 0,
        participants: 0,
      };
      return {
        name: evt.title.length > 16 ? `${evt.title.slice(0, 16)}…` : evt.title,
        Registrations: stats.records,
        Participants: Math.max(stats.participants, Number(evt.registeredCount) || 0),
      };
    });
  }, [events, activeRegistrations]);

  // Chart 5: Registration Trends
  const registrationTrends = useMemo(() => {
    const byDay = new Map();
    activeRegistrations.forEach((reg) => {
      const d = new Date(reg.registeredAt);
      if (Number.isNaN(d.getTime())) return;
      const key = d.toISOString().slice(0, 10);
      const curr = byDay.get(key) || { registrations: 0, participants: 0 };
      curr.registrations += 1;
      curr.participants += Number(reg.participantCount) || 1;
      byDay.set(key, curr);
    });

    return Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([isoDay, val]) => ({
        date: new Date(`${isoDay}T00:00:00`).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        ...val,
      }));
  }, [activeRegistrations]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as {user.name} ({user.title || user.role}) — Real-time
            registration and participant analytics.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/assistant"
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 sm:text-sm"
          >
            Eventify Assistant
          </Link>
          <Link
            to="/admin/colleges"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
          >
            <Building2 className="h-4 w-4 text-indigo-600" />
            College Management
          </Link>
          <Link
            to="/admin/ai-schedule"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
          >
            Schedule Optimizer
          </Link>
          <Link
            to="/admin/volunteers"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
          >
            Volunteers
          </Link>
          <Link
            to="/admin/leaderboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
          >
            Leaderboard &amp; Badges
          </Link>
          <Link
            to="/admin/registrations"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <ClipboardList className="h-4 w-4 text-indigo-600" />
            Manage Registrations
          </Link>
          <Link
            to="/admin/events"
            className="btn-interactive inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" />
            Manage Events
          </Link>
        </div>
      </div>

      <AdminSectionNav />

      {/* 8 Dynamic Registration & Participant KPIs */}
      {showLegacyBanner && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-indigo-950">
                Legacy Browser Data Detected
              </p>
              <p className="text-xs text-indigo-800">
                Existing Eventify events or registrations were found in localStorage. Import them safely into MongoDB without overwriting server records.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                markLegacyMigrated();
                setShowLegacyBanner(false);
              }}
              className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              Dismiss
            </button>
            <button
              type="button"
              disabled={migrating}
              onClick={handleMigrateLegacyData}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {migrating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Import to MongoDB
            </button>
          </div>
        </div>
      )}

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {pendingCollegeSubmissions.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-2xs sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-amber-950">
                  New College Submitted — {pendingCollegeCount} Pending Review
                </h2>
                <p className="text-xs text-amber-800">
                  Students submitted unlisted institutions awaiting directory verification.
                </p>
              </div>
            </div>
            <Link
              to="/admin/colleges?tab=pending"
              className="btn-interactive inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 sm:self-center"
            >
              Review All Submissions
            </Link>
          </div>

          <div className="mt-3 divide-y divide-amber-200/70 rounded-xl border border-amber-200/80 bg-white">
            {pendingCollegeSubmissions.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 sm:text-sm">
                    {sub.submittedName}{' '}
                    <span className="ml-1 font-normal text-slate-500">
                      ({sub.city}, {sub.state})
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Submitted by{' '}
                    {sub.submittedBy
                      ? `${sub.submittedBy.name} (${sub.submittedBy.email})`
                      : 'Student'}{' '}
                    on{' '}
                    {sub.createdAt
                      ? new Date(sub.createdAt).toLocaleString()
                      : 'Recently'}{' '}
                    • ID: <span className="font-mono">{sub.id}</span>
                  </p>
                </div>
                <Link
                  to={`/admin/colleges?tab=pending&submissionId=${encodeURIComponent(sub.id)}`}
                  className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 sm:self-center"
                >
                  Review College
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {loading && events.length === 0 ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading real-time MongoDB analytics...
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Total Registrations"
          value={totalRegistrations}
          subtitle="All submitted records"
          icon={ClipboardList}
          variant="indigo"
        />
        <StatsCard
          title="Individual Registrations"
          value={individualRegistrations.length}
          subtitle="Active solo entries"
          icon={User}
          variant="indigo"
        />
        <StatsCard
          title="Team Registrations"
          value={teamRegistrations.length}
          subtitle={`${totalTeams} active team(s)`}
          icon={Users}
          variant="amber"
        />
        <StatsCard
          title="Total Participants"
          value={totalParticipants}
          subtitle="Active leaders + members"
          icon={CalendarDays}
          variant="emerald"
        />
        <StatsCard
          title="Total Teams"
          value={totalTeams}
          subtitle="Active competing teams"
          icon={Users}
          variant="indigo"
        />
        <StatsCard
          title="Pending Registrations"
          value={pendingRegistrations}
          subtitle="Awaiting approval"
          icon={Clock}
          variant="amber"
        />
        <StatsCard
          title="Approved Registrations"
          value={approvedRegistrations}
          subtitle="Confirmed passes"
          icon={CheckCircle2}
          variant="emerald"
        />
        <StatsCard
          title="Rejected Registrations"
          value={rejectedRegistrations}
          subtitle="Excluded from capacity"
          icon={XCircle}
          variant="amber"
        />
      </div>

      {/* Interactive 3D Campus Capacity Pulse */}
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.28 }}
        className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200/70 hover:shadow-md md:grid-cols-3"
      >
        <div className="relative flex h-44 items-center justify-center rounded-2xl border border-indigo-100/80 bg-gradient-to-br from-indigo-50/70 via-white to-violet-50/70">
          {canRender3D && !isMobile ? (
            <SceneErrorBoundary
              fallback={
                <div className="flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-bold text-indigo-600">
                    {capacityPercent}%
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    Seat Utilization
                  </span>
                </div>
              }
            >
              <Suspense
                fallback={
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                    Loading 3D ring…
                  </div>
                }
              >
                <AdminCapacityScene ratio={capacityRatio} />
              </Suspense>
            </SceneErrorBoundary>
          ) : (
            <div className="flex flex-col items-center justify-center text-center">
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-8 border-indigo-100 bg-white shadow-inner">
                <span className="text-2xl font-bold text-indigo-600">
                  {capacityPercent}%
                </span>
              </div>
              <span className="mt-2 text-xs font-medium text-slate-500">
                Seat Utilization
              </span>
            </div>
          )}
          {canRender3D && !isMobile && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-xl font-bold tracking-tight text-slate-900">
                {capacityPercent}%
              </span>
              <span className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                Filled
              </span>
            </div>
          )}
        </div>

        <div className="space-y-3 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Activity className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Live Campus Capacity Pulse
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time seat occupancy across {events.length} active campus
                  events
                </p>
              </div>
            </div>
            <Link
              to="/admin/analytics"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Open Full Analytics →
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
              <p className="text-[11px] font-medium text-slate-500">
                Active Seats Filled
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {totalParticipants}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
              <p className="text-[11px] font-medium text-slate-500">
                Total Event Capacity
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {totalEventCapacity}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
              <p className="text-[11px] font-medium text-slate-500">
                Remaining Seats
              </p>
              <p className="mt-0.5 text-lg font-bold text-emerald-600">
                {Math.max(0, totalEventCapacity - totalParticipants)}
              </p>
            </div>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 transition-all duration-500"
              style={{ width: `${capacityPercent}%` }}
            />
          </div>
        </div>
      </motion.section>

      {/* Analytics Row 1: Individual vs Team & Registration Trends */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.28 }}
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200/70 hover:shadow-md"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Individual vs Team Split
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Active registration type breakdown
          </p>

          {typeDistribution.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
              No active registrations yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={typeDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={4}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={650}
                  >
                    {typeDistribution.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={DIST_COLORS[idx % DIST_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </motion.section>

        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.28, delay: shouldReduceMotion ? 0 : 0.05 }}
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200/70 hover:shadow-md lg:col-span-2"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Registration Trends
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Registrations and participants over time
          </p>

          {registrationTrends.length === 0 ? (
            <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
              No registration timeline data yet.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={registrationTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="participants"
                    name="Participants"
                    stroke="#4f46e5"
                    fill="#e0e7ff"
                    strokeWidth={2}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={650}
                  />
                  <Area
                    type="monotone"
                    dataKey="registrations"
                    name="Registrations"
                    stroke="#7c3aed"
                    fill="#ede9fe"
                    strokeWidth={2}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={650}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </motion.section>
      </div>

      {/* Analytics Row 2: Department-wise & Year-wise Participant Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.28 }}
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200/70 hover:shadow-md"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Department-wise Participant Distribution
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Total active participants across academic departments
          </p>

          {departmentDistribution.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
              No department data yet.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departmentDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar
                    dataKey="participants"
                    name="Participants"
                    fill="#4f46e5"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={650}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </motion.section>

        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.28, delay: shouldReduceMotion ? 0 : 0.05 }}
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200/70 hover:shadow-md"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Year-wise Participant Distribution
          </h2>
          <p className="mb-4 text-xs text-slate-500">
            Participants grouped by academic year
          </p>

          {yearDistribution.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
              No academic year data yet.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yearDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar
                    dataKey="participants"
                    name="Participants"
                    fill="#7c3aed"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={650}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </motion.section>
      </div>

      {/* Analytics Row 3: Event-wise Registration Distribution */}
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.28 }}
        className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200/70 hover:shadow-md"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Event-wise Registration Distribution
            </h2>
            <p className="text-xs text-slate-500">
              Active registrations and total participants across campus events
            </p>
          </div>
          <Link
            to="/admin/registrations"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            View All Registrations →
          </Link>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={eventDistribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar
                dataKey="Participants"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
                isAnimationActive={!shouldReduceMotion}
                animationDuration={650}
              />
              <Bar
                dataKey="Registrations"
                fill="#10b981"
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
                isAnimationActive={!shouldReduceMotion}
                animationDuration={650}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.section>

      {/* Popular Categories & Recommendation Engagement Analytics (privacy-preserving) */}
      {recAnalytics && (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Popular Categories &amp; Recommendation Engagement
              </h2>
              <p className="text-xs text-slate-500">
                Aggregated category popularity, recommendation impressions, clicks, and wishlist saves (privacy-safe)
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700">
                Impressions: {recAnalytics.summary?.totalImpressions || 0}
              </span>
              <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
                Clicks: {recAnalytics.summary?.totalClicks || 0} (
                {recAnalytics.summary?.overallCtr || 0}% CTR)
              </span>
              <span className="rounded-full bg-rose-50 px-3 py-1 font-semibold text-rose-700">
                Saves: {recAnalytics.summary?.totalWishlistSaves || 0}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Events</th>
                  <th className="px-4 py-2.5">Registrations</th>
                  <th className="px-4 py-2.5">Rec Impressions</th>
                  <th className="px-4 py-2.5">Rec Clicks</th>
                  <th className="px-4 py-2.5">Engagement CTR</th>
                  <th className="px-4 py-2.5">Wishlist Saves</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(recAnalytics.categories || []).map((cat) => (
                  <tr key={cat.category} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {cat.category}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {cat.eventCount}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-indigo-700">
                      {cat.activeRegistrations}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {cat.impressions}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{cat.clicks}</td>
                    <td className="px-4 py-2.5 font-semibold text-emerald-700">
                      {cat.engagementRate}%
                    </td>
                    <td className="px-4 py-2.5 text-rose-600">
                      {cat.wishlistSaves}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Recent Registrations Snapshot */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent Registrations
            </h2>
            <p className="text-xs text-slate-500">
              Latest submissions across Individual &amp; Team registrations
            </p>
          </div>
          <Link
            to="/admin/registrations"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            Open Manage Registrations →
          </Link>
        </div>

        {registrations.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No registrations recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {registrations.slice(0, 5).map((reg) => {
              const event = eventsById.get(reg.eventId);
              return (
                <div
                  key={reg.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {reg.teamName
                        ? `${reg.teamName} (${reg.teamLeader?.name})`
                        : reg.participant?.name || reg.studentName}{' '}
                      <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 capitalize">
                        {reg.registrationType}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {event?.title || 'Event'} • {reg.participantCount}{' '}
                      participant(s)
                    </p>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 capitalize">
                    {reg.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
