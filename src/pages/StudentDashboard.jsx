import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  ClipboardCheck,
  Compass,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import EventCard from '../components/EventCard';
import RecentActivity from '../components/RecentActivity';
import StatsCard from '../components/StatsCard';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  cancelStudentRegistration,
  getAllEvents,
  getAvailableSeats,
  registerStudentForEvent,
} from '../services/eventService';
import { getActivities, getUserRegistrations } from '../services/storage';

export default function StudentDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getAllEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user?.email)
  );
  const [activities, setActivities] = useState(() => getActivities());
  const [cancelTarget, setCancelTarget] = useState(null);

  const eventsById = useMemo(
    () => new Map(events.map((evt) => [evt.id, evt])),
    [events]
  );

  // Only count active registrations whose events still exist
  const activeRegisteredEvents = useMemo(
    () =>
      registrations
        .map((reg) => {
          const event = eventsById.get(reg.eventId);
          return event
            ? { ...event, registrationDate: reg.registeredAt }
            : null;
        })
        .filter(Boolean),
    [registrations, eventsById]
  );

  const registeredEventIds = useMemo(
    () => new Set(activeRegisteredEvents.map((evt) => evt.id)),
    [activeRegisteredEvents]
  );

  const availableEvents = useMemo(
    () =>
      events.filter(
        (evt) =>
          evt.status !== 'Cancelled' &&
          evt.status !== 'Completed' &&
          evt.status !== 'Closed'
      ),
    [events]
  );

  const upcomingRegisteredEvents = useMemo(
    () =>
      activeRegisteredEvents
        .filter(
          (evt) =>
            evt.status !== 'Cancelled' &&
            evt.status !== 'Completed' &&
            evt.status !== 'Closed'
        )
        .sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    [activeRegisteredEvents]
  );

  const recentlyAddedEvents = useMemo(
    () =>
      [...availableEvents]
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
        .slice(0, 4),
    [availableEvents]
  );

  const totalOpenSeats = useMemo(
    () =>
      availableEvents.reduce((sum, evt) => sum + getAvailableSeats(evt), 0),
    [availableEvents]
  );

  const categoryStats = useMemo(
    () =>
      Object.values(
        availableEvents.reduce((acc, evt) => {
          if (!acc[evt.category]) {
            acc[evt.category] = {
              category: evt.category,
              Available: 0,
              Filled: 0,
            };
          }
          acc[evt.category].Filled += evt.registeredCount;
          acc[evt.category].Available += getAvailableSeats(evt);
          return acc;
        }, {})
      ),
    [availableEvents]
  );

  function refreshData() {
    setEvents(getAllEvents());
    setRegistrations(getUserRegistrations(user?.email));
    setActivities(getActivities());
  }

  function handleRegisterToggle(event) {
    if (!event) return;

    if (registeredEventIds.has(event.id)) {
      setCancelTarget(event);
      return;
    }

    const result = registerStudentForEvent(event.id, user);
    if (result.success) {
      toast.success(
        'Registration successful',
        `You are confirmed for "${event.title}".`
      );
      refreshData();
    } else {
      toast.error('Registration unavailable', result.message);
    }
  }

  function handleConfirmCancel() {
    if (!cancelTarget) return;

    const result = cancelStudentRegistration(cancelTarget.id, user);
    if (result.success) {
      toast.success(
        'Registration cancelled',
        `Your pass for "${cancelTarget.title}" was cancelled.`
      );
      refreshData();
    } else {
      toast.error('Cancellation failed', result.message);
    }
    setCancelTarget(null);
  }

  return (
    <div className="space-y-8">
      {/* Gradient Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 p-6 text-white shadow-lg shadow-indigo-950/10 sm:p-8">
        <div className="pointer-events-none absolute -top-12 -right-12 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-violet-400/20 blur-2xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-indigo-50 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Student Portal • {user.department}
              {user.year ? ` (${user.year})` : ''}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome back, {user.name}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-indigo-100">
              Track your upcoming passes, discover newly added college events,
              and reserve seats before they fill up.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link to="/events">
              <Button
                variant="outline"
                className="border-white/25 bg-white text-indigo-700 hover:bg-indigo-50 hover:text-indigo-800"
              >
                <Compass className="h-4 w-4" />
                Browse Events
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Dynamic Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          index={0}
          title="Available Events"
          value={availableEvents.length}
          subtitle="Open for discovery"
          icon={CalendarDays}
          variant="indigo"
          badge="Live"
        />
        <StatsCard
          index={1}
          title="Registered Events"
          value={activeRegisteredEvents.length}
          subtitle="Confirmed passes"
          icon={ClipboardCheck}
          variant="emerald"
        />
        <StatsCard
          index={2}
          title="Upcoming Registered"
          value={upcomingRegisteredEvents.length}
          subtitle="Scheduled on your calendar"
          icon={CalendarCheck2}
          variant="violet"
        />
        <StatsCard
          index={3}
          title="Open Seats"
          value={totalOpenSeats}
          subtitle="Available across campus"
          icon={Ticket}
          variant="amber"
        />
      </div>

      {/* Upcoming Registered Events */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Upcoming Registered Events
            </h2>
            <p className="text-xs text-slate-500">
              Your active passes for upcoming campus events
            </p>
          </div>
          <Link
            to="/student/registrations"
            className="text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
          >
            View All Registrations →
          </Link>
        </div>

        {upcomingRegisteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <ClipboardCheck className="mx-auto mb-3 h-9 w-9 text-slate-300" />
            <h3 className="text-sm font-semibold text-slate-800">
              No upcoming registered events yet
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Browse campus events and register to see your upcoming passes
              here.
            </p>
            <Link to="/events" className="mt-4 inline-block">
              <Button size="sm" variant="primary">
                Browse Events
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {upcomingRegisteredEvents.slice(0, 2).map((event, idx) => (
              <EventCard
                key={event.id}
                index={idx}
                event={event}
                isRegistered
                onRegisterToggle={handleRegisterToggle}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Added Events */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Recently Added Events
            </h2>
            <p className="text-xs text-slate-500">
              Newest workshops, hackathons, and campus showcases
            </p>
          </div>
          <Link
            to="/events"
            className="text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
          >
            Browse All →
          </Link>
        </div>

        {recentlyAddedEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <CalendarDays className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <h3 className="text-base font-semibold text-slate-800">
              No events available right now
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Check back soon for newly published college events.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {recentlyAddedEvents.map((event, idx) => (
              <EventCard
                key={event.id}
                index={idx}
                event={event}
                isRegistered={registeredEventIds.has(event.id)}
                onRegisterToggle={handleRegisterToggle}
              />
            ))}
          </div>
        )}
      </section>

      {/* Analytics + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Seat Availability by Category
              </h2>
              <p className="text-xs text-slate-500">
                Compare filled vs open seats across campus event categories
              </p>
            </div>
          </div>

          {categoryStats.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-500">
              No event data available yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryStats} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.08)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="Filled"
                    fill="#4f46e5"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="Available"
                    fill="#ddd6fe"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <RecentActivity activities={activities} />
      </div>

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="Cancel Registration?"
        message={`Are you sure you want to cancel your registration for "${cancelTarget?.title}"? Your seat will be released immediately.`}
        confirmLabel="Yes, Cancel Pass"
        cancelLabel="Keep Pass"
      />
    </div>
  );
}
