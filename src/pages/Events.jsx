import {
  ArrowUpDown,
  CalendarX2,
  FilterX,
  PlusCircle,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  cancelStudentRegistration,
  getAllEvents,
  registerStudentForEvent,
} from '../services/eventService';
import { getUserRegistrations } from '../services/storage';

const MAIN_CATEGORIES = [
  'Technical',
  'Cultural',
  'Sports',
  'Workshop',
  'Seminar',
];
const FILTER_CATEGORIES = ['All', ...MAIN_CATEGORIES, 'Other'];

const SORT_OPTIONS = [
  { value: 'date-asc', label: 'Upcoming events first' },
  { value: 'latest', label: 'Latest added events' },
  { value: 'name-asc', label: 'Event name A–Z' },
  { value: 'name-desc', label: 'Event name Z–A' },
];

function matchesCategoryFilter(eventCategory, selectedCategory) {
  if (selectedCategory === 'All') return true;
  if (selectedCategory === 'Other') {
    return (
      eventCategory === 'Other' || !MAIN_CATEGORIES.includes(eventCategory)
    );
  }
  return eventCategory === selectedCategory;
}

export default function Events() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getAllEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user?.email)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('date-asc');
  const [hideFullEvents, setHideFullEvents] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);

  const isStudent = user?.role === 'student';
  const registeredIds = useMemo(
    () => new Set(registrations.map((reg) => reg.eventId)),
    [registrations]
  );

  const activeCatalogEvents = useMemo(
    () => events.filter((event) => event.status !== 'Cancelled'),
    [events]
  );

  const categoryCounts = useMemo(() => {
    const counts = { All: activeCatalogEvents.length, Other: 0 };
    MAIN_CATEGORIES.forEach((cat) => {
      counts[cat] = 0;
    });
    activeCatalogEvents.forEach((evt) => {
      if (MAIN_CATEGORIES.includes(evt.category)) {
        counts[evt.category] += 1;
      } else {
        counts.Other += 1;
      }
    });
    return counts;
  }, [activeCatalogEvents]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return activeCatalogEvents
      .filter((event) => {
        if (!matchesCategoryFilter(event.category, selectedCategory)) {
          return false;
        }
        if (hideFullEvents && event.registeredCount >= event.capacity) {
          return false;
        }
        if (!q) return true;

        return (
          event.title.toLowerCase().includes(q) ||
          event.category.toLowerCase().includes(q) ||
          event.venue.toLowerCase().includes(q) ||
          event.organizer.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'latest') {
          return String(b.createdAt || '').localeCompare(
            String(a.createdAt || '')
          );
        }
        if (sortBy === 'name-asc') {
          return a.title.localeCompare(b.title);
        }
        if (sortBy === 'name-desc') {
          return b.title.localeCompare(a.title);
        }
        return String(a.date || '').localeCompare(String(b.date || ''));
      });
  }, [
    activeCatalogEvents,
    searchQuery,
    selectedCategory,
    hideFullEvents,
    sortBy,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedCategory !== 'All' ||
    hideFullEvents ||
    sortBy !== 'date-asc';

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

  function clearFilters() {
    setSearchQuery('');
    setSelectedCategory('All');
    setHideFullEvents(false);
    setSortBy('date-asc');
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <Sparkles className="h-3 w-3" />
            Campus Directory
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {user?.role === 'admin' ? 'Campus Event Catalog' : 'Browse Events'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Showing <span className="font-semibold text-slate-900">{filteredEvents.length}</span>{' '}
            of {activeCatalogEvents.length} campus events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasActiveFilters && (
            <Button variant="outline" size="sm" onClick={clearFilters}>
              <FilterX className="h-3.5 w-3.5" />
              Clear Filters
            </Button>
          )}
          {user?.role === 'admin' && (
            <Link to="/admin/events">
              <Button variant="primary">
                <PlusCircle className="h-4 w-4" />
                Manage Events
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Advanced Search, Category Filters & Sorting Toolbar */}
      <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, category, venue, or organizer..."
              aria-label="Search events"
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2.5 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-indigo-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100">
              <input
                type="checkbox"
                checked={hideFullEvents}
                onChange={(e) => setHideFullEvents(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Open seats only
            </label>

            <div className="relative flex items-center">
              <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Sort events"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white py-2 pr-3.5 pl-8 text-xs font-semibold text-slate-700 transition-all focus:border-indigo-500 focus:outline-none focus:ring-3 focus:ring-indigo-100"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5">
          {FILTER_CATEGORIES.map((category) => {
            const isSelected = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{category}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/80 text-slate-600'
                  }`}
                >
                  {categoryCounts[category] ?? 0}
                </span>
              </button>
            );
          })}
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
          <Button variant="outline" onClick={clearFilters} className="mt-5">
            <FilterX className="h-4 w-4" />
            Clear All Filters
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
        confirmLabel="Yes, Cancel Registration"
        cancelLabel="Keep Registration"
      />
    </div>
  );
}
