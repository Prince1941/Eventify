import {
  CalendarDays,
  ClipboardList,
  PlusCircle,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getActivities,
  getEvents,
  getRegistrations,
  resetDemoData,
} from '../services/storage';

export default function AdminDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() => getRegistrations());
  const [activities, setActivities] = useState(() => getActivities());
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const totalRegistrations = events.reduce(
    (sum, evt) => sum + evt.registeredCount,
    0
  );
  const totalCapacity = events.reduce((sum, evt) => sum + evt.capacity, 0);
  const utilization =
    totalCapacity > 0
      ? Math.round((totalRegistrations / totalCapacity) * 100)
      : 0;

  const chartData = events.map((evt) => ({
    name: evt.title.length > 15 ? `${evt.title.slice(0, 15)}…` : evt.title,
    Registered: evt.registeredCount,
    Capacity: evt.capacity,
  }));

  function handleResetDemo() {
    resetDemoData();
    setEvents(getEvents());
    setRegistrations(getRegistrations());
    setActivities(getActivities());
    toast.info('Sample data restored', 'Events and registrations were reset.');
  }

  return (
    <div className="space-y-8">
      {/* Gradient Admin Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-violet-950 p-6 text-white shadow-lg shadow-slate-950/10 sm:p-8">
        <div className="pointer-events-none absolute -top-16 -right-12 h-56 w-56 rounded-full bg-indigo-500/20 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-violet-500/20 blur-2xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-100 backdrop-blur-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
              Admin Control Center • {user.title || user.department}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome, {user.name}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-300">
              Monitor live campus registrations, track venue capacity, and
              manage all college events from one clean dashboard.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="outline"
              onClick={() => setConfirmResetOpen(true)}
              className="border-white/20 bg-white/10 text-white hover:border-white/30 hover:bg-white/20 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Data
            </Button>
            <Link to="/admin/events">
              <Button className="bg-indigo-500 text-white hover:bg-indigo-400">
                <PlusCircle className="h-4 w-4" />
                Manage Events
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Staggered KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          index={0}
          title="Active Events"
          value={events.length}
          subtitle="Published on campus"
          icon={CalendarDays}
          variant="indigo"
          badge="Live"
        />
        <StatsCard
          index={1}
          title="Total Seats Filled"
          value={totalRegistrations}
          subtitle={`Out of ${totalCapacity} total seats`}
          icon={Users}
          variant="emerald"
        />
        <StatsCard
          index={2}
          title="Student Records"
          value={registrations.length}
          subtitle="Tracked sign-up entries"
          icon={ClipboardList}
          variant="violet"
        />
        <StatsCard
          index={3}
          title="Avg. Utilization"
          value={`${utilization}%`}
          subtitle="Campus-wide occupancy"
          icon={TrendingUp}
          variant="amber"
        />
      </div>

      {/* Analytics + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Event Registrations vs Capacity
              </h2>
              <p className="text-xs text-slate-500">
                Real-time occupancy across published college events
              </p>
            </div>
            <Link
              to="/admin/registrations"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
            >
              View Registrations →
            </Link>
          </div>

          {chartData.length === 0 ? (
            <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-500">
              Create an event to visualize occupancy metrics.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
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
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="Registered"
                    fill="#4f46e5"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="Capacity"
                    fill="#e2e8f0"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <RecentActivity activities={activities} />
      </div>

      {/* Upcoming Events Snapshot */}
      <section>
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Published Campus Events
            </h2>
            <p className="text-xs text-slate-500">
              Quick snapshot of currently active college events
            </p>
          </div>
          <Link
            to="/admin/events"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
          >
            Manage All →
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <CalendarDays className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <h3 className="text-base font-semibold text-slate-800">
              No events published
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Create your first campus event to start accepting student
              registrations.
            </p>
            <Link to="/admin/events" className="mt-4 inline-block">
              <Button>Create Event</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {events.slice(0, 3).map((event, idx) => (
              <EventCard
                key={event.id}
                index={idx}
                event={event}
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
      />

      <ConfirmDialog
        isOpen={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={handleResetDemo}
        title="Reset Sample Data?"
        message="This will restore the default sample events, registrations, and activity feed in localStorage."
        confirmLabel="Reset Data"
      />
    </div>
  );
}
