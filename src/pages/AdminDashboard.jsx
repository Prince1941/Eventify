import {
  CalendarDays,
  ClipboardList,
  PlusCircle,
  RotateCcw,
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
import StatsCard from '../components/StatsCard';
import { useAuth } from '../context/AuthContext';
import { getEvents, getRegistrations, resetDemoData } from '../services/storage';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() => getRegistrations());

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
    name: evt.title.length > 16 ? `${evt.title.slice(0, 16)}…` : evt.title,
    Registered: evt.registeredCount,
    Capacity: evt.capacity,
  }));

  function handleResetDemo() {
    resetDemoData();
    setEvents(getEvents());
    setRegistrations(getRegistrations());
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as {user.name} ({user.title || user.role}) — Monitor campus
            events and student registrations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Sample Data
          </button>
          <Link
            to="/admin/events"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" />
            Manage Events
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          title="Active Events"
          value={events.length}
          subtitle="Published on campus portal"
          icon={CalendarDays}
          variant="indigo"
          badge="Live"
        />
        <StatsCard
          title="Total Registrations"
          value={totalRegistrations}
          subtitle={`${registrations.length} student record(s) tracked`}
          icon={Users}
          variant="emerald"
        />
        <StatsCard
          title="Overall Capacity"
          value={totalCapacity}
          subtitle={`${utilization}% seats filled`}
          icon={ClipboardList}
          variant="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-2">
          <h2 className="mb-1 text-lg font-semibold text-slate-900">
            Event Registrations vs Capacity
          </h2>
          <p className="mb-6 text-sm text-slate-500">
            Live seat occupancy across all college events.
          </p>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="Registered" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Capacity" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Quick Actions
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Jump directly to common administrative tasks.
            </p>

            <div className="mt-5 space-y-3">
              <Link
                to="/admin/events"
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-sm font-medium text-slate-800 transition-all hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
              >
                <span className="flex items-center gap-2.5">
                  <PlusCircle className="h-4 w-4 text-indigo-600" />
                  Create or Edit Events
                </span>
                <span className="text-xs text-slate-400">→</span>
              </Link>

              <Link
                to="/admin/registrations"
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-sm font-medium text-slate-800 transition-all hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
              >
                <span className="flex items-center gap-2.5">
                  <ClipboardList className="h-4 w-4 text-emerald-600" />
                  Manage Registrations
                </span>
                <span className="text-xs text-slate-400">→</span>
              </Link>

              <Link
                to="/events"
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-sm font-medium text-slate-800 transition-all hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
              >
                <span className="flex items-center gap-2.5">
                  <CalendarDays className="h-4 w-4 text-amber-600" />
                  View Public Event Catalog
                </span>
                <span className="text-xs text-slate-400">→</span>
              </Link>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
            Changes made to events or student registrations are saved
            automatically to <code className="font-semibold">localStorage</code>.
          </div>
        </section>
      </div>
    </div>
  );
}
