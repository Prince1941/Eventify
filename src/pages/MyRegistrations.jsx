import {
  CalendarCheck2,
  ClipboardCheck,
  Compass,
  FilterX,
  History,
  Search,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import StatsCard from '../components/StatsCard';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  cancelStudentRegistration,
  getAllEvents,
} from '../services/eventService';
import { getUserRegistrations } from '../services/storage';

function formatRegistrationDate(isoString) {
  if (!isoString) return 'Recently';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function isPastEvent(event) {
  if (!event) return false;
  if (event.status === 'Completed' || event.status === 'Past') return true;
  if (event.status === 'Upcoming') return false;
  const today = new Date().toISOString().slice(0, 10);
  return Boolean(event.date && event.date < today);
}

export default function MyRegistrations() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getAllEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user?.email)
  );
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);

  const eventsById = useMemo(
    () => new Map(events.map((evt) => [evt.id, evt])),
    [events]
  );

  // Filter out deleted or cancelled events so only active valid passes display
  const activeRegistrations = useMemo(
    () =>
      registrations
        .map((reg) => {
          const event = eventsById.get(reg.eventId);
          if (!event || event.status === 'Cancelled') return null;
          return {
            ...event,
            registrationId: reg.id,
            registeredAt: reg.registeredAt,
            registrationStatus: reg.status || 'Confirmed',
            isPast: isPastEvent(event),
          };
        })
        .filter(Boolean)
        .sort((a, b) =>
          String(b.registeredAt || '').localeCompare(String(a.registeredAt || ''))
        ),
    [registrations, eventsById]
  );

  const upcomingCount = useMemo(
    () => activeRegistrations.filter((evt) => !evt.isPast).length,
    [activeRegistrations]
  );

  const pastCount = useMemo(
    () => activeRegistrations.filter((evt) => evt.isPast).length,
    [activeRegistrations]
  );

  const uniqueCategories = useMemo(
    () => new Set(activeRegistrations.map((evt) => evt.category)).size,
    [activeRegistrations]
  );

  const filteredRegistrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return activeRegistrations.filter((event) => {
      if (statusFilter === 'upcoming' && event.isPast) return false;
      if (statusFilter === 'past' && !event.isPast) return false;
      if (!q) return true;
      return event.title.toLowerCase().includes(q);
    });
  }, [activeRegistrations, statusFilter, searchQuery]);

  function handleConfirmCancel() {
    if (!cancelTarget) return;

    const result = cancelStudentRegistration(cancelTarget.id, user);
    if (result.success) {
      toast.success(
        'Registration cancelled',
        `Your registration for "${cancelTarget.title}" was cancelled and your seat was released.`
      );
      setEvents(getAllEvents());
      setRegistrations(getUserRegistrations(user?.email));
    } else {
      toast.error('Cancellation failed', result.message);
    }
    setCancelTarget(null);
  }

  function clearFilters() {
    setStatusFilter('all');
    setSearchQuery('');
  }

  const filterTabs = [
    { id: 'all', label: 'All Registrations', count: activeRegistrations.length },
    { id: 'upcoming', label: 'Upcoming', count: upcomingCount },
    { id: 'past', label: 'Past', count: pastCount },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-100">
            <Sparkles className="h-3 w-3" />
            Student Passes
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My Registrations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track and manage your active campus event registrations (
            {activeRegistrations.length} confirmed).
          </p>
        </div>

        <Link to="/events">
          <Button variant="outline">
            <Compass className="h-4 w-4" />
            Browse More Events
          </Button>
        </Link>
      </div>

      {/* Dynamic Registration Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          index={0}
          title="Confirmed Passes"
          value={activeRegistrations.length}
          subtitle={`For ${user?.name}`}
          icon={ClipboardCheck}
          variant="emerald"
          badge="Active"
        />
        <StatsCard
          index={1}
          title="Upcoming Events"
          value={upcomingCount}
          subtitle={`${pastCount} past registration(s)`}
          icon={CalendarCheck2}
          variant="indigo"
        />
        <StatsCard
          index={2}
          title="Categories Joined"
          value={uniqueCategories}
          subtitle="Across campus clubs"
          icon={Ticket}
          variant="violet"
        />
      </div>

      {/* Upcoming / Past Filter Tabs & Search Bar */}
      {activeRegistrations.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {filterTabs.map((tab) => {
              const isSelected = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {tab.id === 'past' && <History className="h-3.5 w-3.5" />}
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by event name..."
              aria-label="Search registered events by name"
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-indigo-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Registrations List or Empty States */}
      {activeRegistrations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
            <ClipboardCheck className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-800">
            No active registrations yet
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            Explore upcoming hackathons, cultural showcases, and workshops to
            reserve your first pass.
          </p>
          <Link to="/events" className="mt-5 inline-block">
            <Button variant="primary">
              <Compass className="h-4 w-4" />
              Browse Events
            </Button>
          </Link>
        </div>
      ) : filteredRegistrations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <History className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No {statusFilter === 'all' ? '' : statusFilter} registrations match
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search or switching registration filters.
          </p>
          <Button variant="outline" onClick={clearFilters} className="mt-5">
            <FilterX className="h-4 w-4" />
            Show All Registrations
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredRegistrations.map((event, idx) => (
            <EventCard
              key={event.id}
              index={idx}
              event={event}
              isRegistered
              registrationInfo={{
                status: event.isPast
                  ? `${event.registrationStatus} • Past`
                  : event.registrationStatus,
                registeredAt: formatRegistrationDate(event.registeredAt),
              }}
              onRegisterToggle={(evt) => setCancelTarget(evt)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="Cancel Registration?"
        message={
          cancelTarget
            ? `Are you sure you want to cancel your registration for "${cancelTarget.title}" (${cancelTarget.date} at ${cancelTarget.venue})? Your seat will be released immediately.`
            : ''
        }
        confirmLabel="Yes, Cancel Registration"
        cancelLabel="Keep Registration"
      />
    </div>
  );
}
