import {
  Award,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  HeartHandshake,
  Loader2,
  Star,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AdminSectionNav from '../components/AdminSectionNav';
import { CATEGORY_STYLES } from '../components/EventMediaBanner';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import { getAdvancedAnalyticsAdmin, getAllEvents } from '../services/eventService';

const CATEGORIES = Object.keys(CATEGORY_STYLES);
const PIE_COLORS = ['#4f46e5', '#7c3aed', '#2563eb', '#10b981', '#f59e0b', '#ec4899'];

export default function AdminAdvancedAnalyticsPage() {
  const [events, setEvents] = useState([]);
  const [data, setData] = useState(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('All');
  const [eventId, setEventId] = useState('All');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [res, evList] = await Promise.all([
        getAdvancedAnalyticsAdmin({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          category,
          eventId,
        }),
        getAllEvents().catch(() => []),
      ]);
      setData(res);
      setEvents(Array.isArray(evList) ? evList : []);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Analytics Load Failed',
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, category, eventId]);

  useEffect(() => {
    const id = setTimeout(loadAnalytics, 0);
    return () => clearTimeout(id);
  }, [loadAnalytics]);

  const s = data?.summary || {};
  const c = data?.charts || {};

  return (
    <div className="animate-page-enter space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Advanced Enterprise Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Real-time MongoDB metrics explicitly distinguishing registration records from unique participants, team vs. individual seats, and verified attendance.
        </p>
      </div>

      <AdminSectionNav />

      {/* Date-range & scope filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
          aria-label="Start date"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
          aria-label="End date"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Events</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Aggregating enterprise metrics...
        </div>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatsCard
              title="Total Events"
              value={s.totalEvents ?? 0}
              subtitle={`${s.upcomingEvents ?? 0} upcoming • ${s.completedEvents ?? 0} completed`}
              icon={CalendarDays}
              variant="indigo"
            />
            <StatsCard
              title="Total Registrations"
              value={s.totalRegistrations ?? 0}
              subtitle={`${s.pendingRegistrations ?? 0} pending • ${s.rejectedRegistrations ?? 0} rejected`}
              icon={ClipboardList}
              variant="amber"
            />
            <StatsCard
              title="Unique Participants"
              value={s.uniqueParticipants ?? 0}
              subtitle={`Individual: ${s.individualParticipants ?? 0} • Team: ${s.teamParticipants ?? 0}`}
              icon={Users}
              variant="emerald"
            />
            <StatsCard
              title="Verified Attendees"
              value={s.totalAttendees ?? 0}
              subtitle={`Attendance Rate: ${s.attendancePercentage ?? 0}%`}
              icon={UserCheck}
              variant="indigo"
            />
            <StatsCard
              title="Waitlist Entries"
              value={s.waitlistEntries ?? 0}
              subtitle={`${s.waitlistParticipants ?? 0} waitlisted people`}
              icon={Clock}
              variant="amber"
            />
            <StatsCard
              title="Volunteer Participation"
              value={s.volunteerParticipants ?? 0}
              subtitle={`${s.volunteerVerifiedCompletions ?? 0} verified (${s.volunteerHoursTotal ?? 0} hrs)`}
              icon={HeartHandshake}
              variant="emerald"
            />
            <StatsCard
              title="Certificates & Rating"
              value={s.certificatesGenerated ?? 0}
              subtitle={`Avg Rating: ${s.averageRating || 0}★ (${s.feedbackCount || 0} reviews)`}
              icon={Award}
              variant="indigo"
            />
            <StatsCard
              title="Venue Utilization"
              value={`${s.venueUtilizationPercent ?? 0}%`}
              subtitle={`${s.approvedBookingsCount ?? 0} bookings • ${s.activeVenuesCount ?? 0} venues`}
              icon={Building2}
              variant="emerald"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-900">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>
              <strong>Popular Categories:</strong>{' '}
              {(s.popularCategories || []).length > 0
                ? s.popularCategories
                    .slice(0, 4)
                    .map((cat) => `${cat.category} (${cat.participants} people)`)
                    .join(' • ')
                : 'No participant activity yet'}
            </span>
            <span className="ml-auto inline-flex items-center gap-1 font-semibold">
              <Star className="h-3.5 w-3.5 text-amber-500" />
              Active Certificate Total: {s.certificatesGenerated ?? 0} /{' '}
              {s.certificatesTotal ?? 0}
            </span>
          </div>

          {/* 8 Interactive Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* 1. Registrations Over Time */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                1. Registrations &amp; People Over Time
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={c.registrationsOverTime || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="registrations"
                      name="Reg. Records"
                      stroke="#4f46e5"
                      fill="#e0e7ff"
                    />
                    <Area
                      type="monotone"
                      dataKey="participants"
                      name="People Seats"
                      stroke="#10b981"
                      fill="#d1fae5"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Attendance Trends */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                2. Verified Attendance Trends
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={c.attendanceTrends || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="attendees"
                      name="Checked-In Attendees"
                      stroke="#7c3aed"
                      strokeWidth={2.5}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 3. Department Participation */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                3. Department Participation vs. Attendance
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={(c.departmentParticipation || []).slice(0, 6)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="participants" name="Registered People" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="attendees" name="Attended" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4. Event Category Distribution */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                4. Event Category Distribution
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={c.categoryDistribution || []}
                      dataKey="events"
                      nameKey="category"
                      innerRadius={50}
                      outerRadius={85}
                    >
                      {(c.categoryDistribution || []).map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 5. Registration Status Distribution */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                5. Registration Status Distribution
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={c.registrationStatusDistribution || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Registrations" fill="#2563eb" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="participants" name="Participants" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 6. Event Popularity */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                6. Event Popularity (People vs. Attendees)
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={c.eventPopularity || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="title" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="participants" name="Registered Seats" fill="#7c3aed" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="attendees" name="Verified Attendees" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 7. Volunteer Participation */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                7. Volunteer Participation &amp; Hours
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={c.volunteerParticipation || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="eventTitle" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="volunteers" name="Volunteers" fill="#0d9488" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="hoursWorked" name="Hours" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 8. Feedback Ratings */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                8. Verified Feedback Rating Breakdown
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={c.feedbackRatings || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="rating" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Reviews" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {s.rejectedRegistrations > 0 && (
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <XCircle className="h-3.5 w-3.5 text-red-500" />
              Note: {s.rejectedRegistrations} rejected and{' '}
              {s.cancelledRegistrations} cancelled registration(s) are excluded from active participant capacity metrics.
            </p>
          )}
        </>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
