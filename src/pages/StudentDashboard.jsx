import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useState } from 'react';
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
import EventDetailsModal from '../components/EventDetailsModal';
import RecentActivity from '../components/RecentActivity';
import StatsCard from '../components/StatsCard';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  cancelRegistration,
  getActivities,
  getEvents,
  getUserRegistrations,
  registerForEvent,
} from '../services/storage';

export default function StudentDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user.email)
  );
  const [activities, setActivities] = useState(() => getActivities());
  const [selectedEvent, setSelectedEvent] = useState(null);

  const registeredEventIds = new Set(registrations.map((reg) => reg.eventId));
  const totalAvailableSeats = events.reduce(
    (sum, evt) => sum + Math.max(0, evt.capacity - evt.registeredCount),
    0
  );

  // Category distribution for Recharts
  const categoryStats = Object.values(
    events.reduce((acc, evt) => {
      if (!acc[evt.category]) {
        acc[evt.category] = { category: evt.category, Available: 0, Filled: 0 };
      }
      acc[evt.category].Filled += evt.registeredCount;
      acc[evt.category].Available += Math.max(
        0,
        evt.capacity - evt.registeredCount
      );
      return acc;
    }, {})
  );

  function refreshData() {
    setEvents(getEvents());
    setRegistrations(getUserRegistrations(user.email));
    setActivities(getActivities());
  }

  function handleToggleRegistration(eventId) {
    const isRegistered = registeredEventIds.has(eventId);
    const result = isRegistered
      ? cancelRegistration(eventId, user.email)
      : registerForEvent(eventId, user.email);

    if (result.success) {
      if (isRegistered) {
        toast.info(
          'Registration cancelled',
          `Your pass for "${result.event?.title}" has been released.`
        );
      } else {
        toast.success(
          'Registration successful',
          `You're confirmed for "${result.event?.title}".`
        );
      }
      refreshData();
    } else {
      toast.error('Action unavailable', result.message);
    }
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
              Student Workspace • {user.department}
              {user.year ? ` (${user.year})` : ''}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome back, {user.name}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-indigo-100">
              Explore upcoming campus hackathons, workshops, and cultural
              showcases. Reserve your seat with one click.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link to="/events">
              <Button
                variant="outline"
                className="border-white/25 bg-white text-indigo-700 hover:bg-indigo-50 hover:text-indigo-800"
              >
                Browse Events
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Staggered Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          index={0}
          title="Campus Events"
          value={events.length}
          subtitle="Published this semester"
          icon={CalendarDays}
          variant="indigo"
          badge="Live"
        />
        <StatsCard
          index={1}
          title="My Registrations"
          value={registrations.length}
          subtitle="Active student passes"
          icon={ClipboardCheck}
          variant="emerald"
        />
        <StatsCard
          index={2}
          title="Available Seats"
          value={totalAvailableSeats}
          subtitle="Open spots across campus"
          icon={Ticket}
          variant="violet"
        />
      </div>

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

      {/* Upcoming Events Grid */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Upcoming Events
            </h2>
            <p className="text-xs text-slate-500">
              Handpicked highlights happening soon on campus
            </p>
          </div>
          <Link
            to="/student/registrations"
            className="text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
          >
            My Registrations →
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <CalendarDays className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <h3 className="text-base font-semibold text-slate-800">
              No upcoming events
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Check back soon for newly announced college events.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {events.slice(0, 4).map((event, idx) => (
              <EventCard
                key={event.id}
                index={idx}
                event={event}
                isRegistered={registeredEventIds.has(event.id)}
                onRegisterToggle={handleToggleRegistration}
                onViewDetails={(evt) => setSelectedEvent(evt)}
              />
            ))}
          </div>
        )}
      </section>

      <EventDetailsModal
        event={selectedEvent}
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        isRegistered={
          selectedEvent ? registeredEventIds.has(selectedEvent.id) : false
        }
        onRegisterToggle={handleToggleRegistration}
      />
    </div>
  );
}
