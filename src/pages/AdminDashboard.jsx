import {
  ArrowRight,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  LayoutGrid,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminAnalyticsCharts from '../components/AdminAnalyticsCharts';
import StatsCard from '../components/StatsCard';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { DEMO_USERS } from '../data/initialData';
import { getEvents, getRegistrations } from '../services/storage';

const CATEGORY_BADGES = {
  Technical: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100',
  Cultural: 'bg-violet-50 text-violet-700 ring-1 ring-violet-100',
  Workshop: 'bg-blue-50 text-blue-700 ring-1 ring-blue-100',
  Sports: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  Seminar: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  Other: 'bg-teal-50 text-teal-700 ring-1 ring-teal-100',
};

function formatShortDate(isoString) {
  if (!isoString) return '—';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateKey(isoString) {
  if (!isoString) return null;
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

export default function AdminDashboard() {
  const { user } = useAuth();

  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() => getRegistrations());
  const [formattedToday] = useState(() =>
    new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  );

  // Keep metrics synced if underlying localStorage changes or window regains focus
  useEffect(() => {
    function syncFromStorage() {
      setEvents(getEvents());
      setRegistrations(getRegistrations());
    }

    window.addEventListener('focus', syncFromStorage);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener('focus', syncFromStorage);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  const eventsById = useMemo(
    () => new Map(events.map((evt) => [evt.id, evt])),
    [events]
  );

  const usersByEmail = useMemo(
    () => new Map(DEMO_USERS.map((usr) => [usr.email.toLowerCase(), usr])),
    []
  );

  // Active registrations only (exclude Cancelled and events that no longer exist)
  const activeRegistrations = useMemo(
    () =>
      registrations
        .filter((reg) => reg.status !== 'Cancelled')
        .map((reg) => {
          const event = eventsById.get(reg.eventId);
          if (!event || event.status === 'Cancelled') return null;

          const studentEmail = reg.studentEmail || reg.userEmail || '';
          const knownUser = usersByEmail.get(studentEmail.toLowerCase());
          const studentName = reg.studentName || knownUser?.name || studentEmail;

          return {
            ...reg,
            studentName,
            studentEmail,
            eventTitle: event.title,
            eventCategory: event.category || 'Other',
          };
        })
        .filter(Boolean),
    [registrations, eventsById, usersByEmail]
  );

  // Map active registration record counts per eventId
  const trackedCountsByEvent = useMemo(() => {
    const map = new Map();
    activeRegistrations.forEach((reg) => {
      map.set(reg.eventId, (map.get(reg.eventId) || 0) + 1);
    });
    return map;
  }, [activeRegistrations]);

  // 4 Required Statistics
  const totalEvents = events.length;
  const totalRegistrations = activeRegistrations.length;
  const upcomingEventsCount = useMemo(
    () =>
      events.filter(
        (evt) =>
          evt.status !== 'Cancelled' &&
          evt.status !== 'Completed' &&
          evt.status !== 'Past' &&
          evt.status !== 'Closed'
      ).length,
    [events]
  );
  const totalCategoriesCount = useMemo(
    () => new Set(events.map((evt) => evt.category).filter(Boolean)).size,
    [events]
  );

  // Analytics 1: Registration Trends (by registration date)
  const registrationTrends = useMemo(() => {
    const byDay = new Map();
    activeRegistrations.forEach((reg) => {
      const key = formatDateKey(reg.registeredAt);
      if (!key) return;
      byDay.set(key, (byDay.get(key) || 0) + 1);
    });

    return Array.from(byDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([isoDay, count]) => ({
        date: new Date(`${isoDay}T00:00:00`).toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
        }),
        registrations: count,
      }));
  }, [activeRegistrations]);

  // Analytics 2: Event Category Distribution (number of events per category)
  const categoryDistribution = useMemo(() => {
    const counts = new Map();
    events.forEach((evt) => {
      const cat = evt.category || 'Other';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);
  }, [events]);

  // Analytics 3: Popular Events (highest active registrations)
  const popularEvents = useMemo(
    () =>
      events
        .map((evt) => {
          const activeCount = Math.max(
            trackedCountsByEvent.get(evt.id) || 0,
            Number(evt.registeredCount) || 0
          );
          return {
            id: evt.id,
            name: evt.title.length > 18 ? `${evt.title.slice(0, 18)}…` : evt.title,
            registrations: activeCount,
            capacity: Number(evt.capacity) || 0,
          };
        })
        .sort((a, b) => b.registrations - a.registrations)
        .slice(0, 6),
    [events, trackedCountsByEvent]
  );

  // Recent Events (latest 5)
  const recentEvents = useMemo(
    () =>
      [...events]
        .sort((a, b) =>
          String(b.createdAt || b.date || '').localeCompare(
            String(a.createdAt || a.date || '')
          )
        )
        .slice(0, 5),
    [events]
  );

  // Recent Registrations (latest 5 active)
  const recentRegistrations = useMemo(
    () =>
      [...activeRegistrations]
        .sort((a, b) =>
          String(b.registeredAt || '').localeCompare(String(a.registeredAt || ''))
        )
        .slice(0, 5),
    [activeRegistrations]
  );

  return (
    <div className="space-y-8">
      {/* A. Welcome Section & F. Quick Actions */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-violet-950 p-6 text-white shadow-lg shadow-slate-950/10 sm:p-8">
        <div className="pointer-events-none absolute -top-16 -right-12 h-56 w-56 rounded-full bg-indigo-500/20 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-violet-500/20 blur-2xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-indigo-100 backdrop-blur-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
                Welcome, Admin
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-slate-200">
                <Calendar className="h-3.5 w-3.5 text-indigo-300" />
                {formattedToday}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              {user?.name || 'Administrator'} — Analytics Overview
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-slate-300">
              Monitor live campus event performance, registration trends,
              category distribution, and student activity in one place.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link to="/admin/events">
              <Button className="bg-indigo-500 text-white hover:bg-indigo-400">
                <CalendarPlus className="h-4 w-4" />
                Manage Events
              </Button>
            </Link>
            <Link to="/admin/registrations">
              <Button
                variant="outline"
                className="border-white/20 bg-white/10 text-white hover:border-white/30 hover:bg-white/20 hover:text-white"
              >
                <ClipboardList className="h-4 w-4" />
                View Registrations
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* B. Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          index={0}
          title="Total Events"
          value={totalEvents}
          subtitle="Stored in eventify_events"
          icon={CalendarDays}
          variant="indigo"
          badge="Live"
        />
        <StatsCard
          index={1}
          title="Total Registrations"
          value={totalRegistrations}
          subtitle="Active student registrations"
          icon={Users}
          variant="emerald"
        />
        <StatsCard
          index={2}
          title="Upcoming Events"
          value={upcomingEventsCount}
          subtitle="Scheduled ahead on campus"
          icon={CalendarCheck2}
          variant="violet"
        />
        <StatsCard
          index={3}
          title="Event Categories"
          value={totalCategoriesCount}
          subtitle="Distinct active categories"
          icon={LayoutGrid}
          variant="amber"
        />
      </div>

      {/* C. Registration Analytics (Recharts) */}
      <AdminAnalyticsCharts
        registrationTrends={registrationTrends}
        categoryDistribution={categoryDistribution}
        popularEvents={popularEvents}
      />

      {/* D. Recent Events & E. Recent Registrations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* D. Recent Events */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Recent Events
                </h2>
                <p className="text-xs text-slate-500">
                  Latest events published on Eventify
                </p>
              </div>
              <Link to="/admin/events">
                <Button size="sm" variant="outline">
                  View All
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            {recentEvents.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
                <CalendarDays className="mb-2 h-8 w-8 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">
                  No events available
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Events created by the team will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentEvents.map((evt) => {
                  const catBadge =
                    CATEGORY_BADGES[evt.category] || CATEGORY_BADGES.Other;
                  const regCount = Math.max(
                    trackedCountsByEvent.get(evt.id) || 0,
                    Number(evt.registeredCount) || 0
                  );
                  return (
                    <div
                      key={evt.id}
                      className="flex flex-col justify-between gap-2 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {evt.title}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${catBadge}`}
                          >
                            {evt.category}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {evt.date}
                          </span>
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {evt.venue}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 text-left sm:text-right">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                          <Users className="h-3.5 w-3.5 text-indigo-500" />
                          {regCount}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* E. Recent Registrations */}
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Recent Registrations
                </h2>
                <p className="text-xs text-slate-500">
                  Latest active student sign-ups
                </p>
              </div>
              <Link to="/admin/registrations">
                <Button size="sm" variant="outline">
                  View All
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            {recentRegistrations.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
                <ClipboardList className="mb-2 h-8 w-8 text-slate-300" />
                <p className="text-sm font-semibold text-slate-700">
                  No active registrations yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Student registrations will appear here once submitted.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentRegistrations.map((reg) => (
                  <div
                    key={reg.id}
                    className="flex flex-col justify-between gap-2 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {reg.studentName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {reg.studentEmail}
                      </p>
                      <p className="mt-1 truncate text-xs font-medium text-indigo-700">
                        {reg.eventTitle}
                      </p>
                    </div>

                    <span className="shrink-0 text-xs font-medium text-slate-500">
                      {formatShortDate(reg.registeredAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
