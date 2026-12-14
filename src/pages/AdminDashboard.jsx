import { CalendarDays, PlusCircle, RotateCcw, Users } from 'lucide-react';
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
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { getEvents, resetDemoData } from '../services/storage';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [events, setEvents] = useState(() => getEvents());

  const totalRegistrations = events.reduce(
    (sum, evt) => sum + evt.registeredCount,
    0
  );
  const totalCapacity = events.reduce((sum, evt) => sum + evt.capacity, 0);

  const chartData = events.map((evt) => ({
    name: evt.title.length > 18 ? `${evt.title.slice(0, 18)}…` : evt.title,
    Registered: evt.registeredCount,
    Capacity: evt.capacity,
  }));

  function handleResetDemo() {
    resetDemoData();
    setEvents(getEvents());
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Signed in as {user.name} ({user.title || user.role})
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
              Reset Sample Data
            </button>
            <Link
              to="/admin/events"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              Manage Events
            </Link>
          </div>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">Active Events</p>
              <CalendarDays className="h-5 w-5 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900">{events.length}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Total Registrations
              </p>
              <Users className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-emerald-700">
              {totalRegistrations}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-sm font-medium text-slate-500">Overall Capacity</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {totalCapacity}
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="mb-1 text-lg font-semibold text-slate-900">
            Event Registrations vs Capacity
          </h2>
          <p className="mb-6 text-sm text-slate-500">
            Live overview powered by Recharts and localStorage data.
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
      </main>
    </div>
  );
}
