import { CalendarX2, PlusCircle, Search, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  EVENT_CATEGORIES,
  cancelStudentRegistration,
  getAllEvents,
  getAvailableSeats,
  registerStudentForEvent,
} from '../services/eventService';
import { getUserRegistrations } from '../services/storage';

const CATEGORIES = ['All', ...EVENT_CATEGORIES];

export default function Events() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getAllEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user?.email)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('date');
  const [cancelTarget, setCancelTarget] = useState(null);

  const isStudent = user?.role === 'student';
  const registeredIds = useMemo(
    () => new Set(registrations.map((reg) => reg.eventId)),
    [registrations]
  );

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return events
      .filter((event) => {
        if (event.status === 'Cancelled') return false;
        const matchesCategory =
          selectedCategory === 'All' || event.category === selectedCategory;
        const matchesQuery =
          !q ||
          event.title.toLowerCase().includes(q) ||
          event.description.toLowerCase().includes(q) ||
          event.category.toLowerCase().includes(q) ||
          event.organizer.toLowerCase().includes(q) ||
          event.venue.toLowerCase().includes(q);
        return matchesCategory && matchesQuery;
      })
      .sort((a, b) => {
        if (sortBy === 'seats') {
          return getAvailableSeats(b) - getAvailableSeats(a);
        }
        if (sortBy === 'popular') {
          return b.registeredCount - a.registeredCount;
        }
        if (sortBy === 'recent') {
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        }
        return String(a.date).localeCompare(String(b.date));
      });
  }, [events, searchQuery, selectedCategory, sortBy]);

  function refreshData() {
    setEvents(getAllEvents());
    setRegistrations(getUserRegistrations(user?.email));
  }

  function handleRegisterToggle(event) {
    if (!isStudent || !event) return;

    if (registeredIds.has(event.id)) {
      setCancelTarget(event);
      return;
    }

    const result = registerStudentForEvent(event.id, user);
    if (result.success) {
      toast.success(
        'Registration successful',
        `Your seat for "${event.title}" is confirmed.`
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
        `Released your seat for "${cancelTarget.title}".`
      );
      refreshData();
    } else {
      toast.error('Cancellation failed', result.message);
    }
    setCancelTarget(null);
  }

  function resetFilters() {
    setSearchQuery('');
    setSelectedCategory('All');
    setSortBy('date');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {user?.role === 'admin' ? 'Campus Event Catalog' : 'Browse Events'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Showing {filteredEvents.length} of {events.length} scheduled college{' '}
            {events.length === 1 ? 'event' : 'events'}.
          </p>
        </div>

        {user?.role === 'admin' && (
          <Link to="/admin/events">
            <Button variant="primary">
              <PlusCircle className="h-4 w-4" />
              Manage Events
            </Button>
          </Link>
        )}
      </div>

      {/* Search, Category Filter & Sort Toolbar */}
      <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, venue, organizer, or topic..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2.5 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-indigo-100"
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

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            <select
              aria-label="Sort events"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-all focus:border-indigo-500 focus:outline-none focus:ring-3 focus:ring-indigo-100"
            >
              <option value="date">Sort: Upcoming Date</option>
              <option value="recent">Sort: Recently Added</option>
              <option value="popular">Sort: Most Popular</option>
              <option value="seats">Sort: Most Seats Open</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                selectedCategory === category
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Event Grid */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CalendarX2 className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No matching events found
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search terms or switching to another category.
          </p>
          <Button variant="outline" onClick={resetFilters} className="mt-5">
            Reset Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((event, idx) => (
            <EventCard
              key={event.id}
              index={idx}
              event={event}
              isRegistered={isStudent && registeredIds.has(event.id)}
              onRegisterToggle={isStudent ? handleRegisterToggle : undefined}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="Cancel Registration?"
        message={`Are you sure you want to cancel your registration for "${cancelTarget?.title}"? Your seat will become available to other students.`}
        confirmLabel="Yes, Cancel Pass"
        cancelLabel="Keep Pass"
      />
    </div>
  );
}
