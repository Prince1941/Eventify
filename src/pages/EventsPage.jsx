import { CalendarX2, PlusCircle, Search, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import EventDetailsModal from '../components/EventDetailsModal';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  cancelRegistration,
  getEvents,
  getUserRegistrations,
  registerForEvent,
} from '../services/storage';

const CATEGORIES = [
  'All',
  'Technical',
  'Cultural',
  'Workshop',
  'Sports',
  'Seminar',
];

export default function EventsPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user.email)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('date');
  const [selectedEvent, setSelectedEvent] = useState(null);

  const registeredIds = new Set(registrations.map((reg) => reg.eventId));

  const filteredEvents = events
    .filter((event) => {
      const matchesCategory =
        selectedCategory === 'All' || event.category === selectedCategory;
      const q = searchQuery.toLowerCase();
      const matchesQuery =
        event.title.toLowerCase().includes(q) ||
        event.organizer.toLowerCase().includes(q) ||
        event.venue.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    })
    .sort((a, b) => {
      if (sortBy === 'seats') {
        return (
          b.capacity -
          b.registeredCount -
          (a.capacity - a.registeredCount)
        );
      }
      if (sortBy === 'popular') {
        return b.registeredCount - a.registeredCount;
      }
      return String(a.date).localeCompare(String(b.date));
    });

  function handleAction(eventId) {
    if (user.role !== 'student') return;

    const isRegistered = registeredIds.has(eventId);
    const result = isRegistered
      ? cancelRegistration(eventId, user.email)
      : registerForEvent(eventId, user.email);

    if (result.success) {
      if (isRegistered) {
        toast.info(
          'Registration cancelled',
          `Released your seat for "${result.event?.title}".`
        );
      } else {
        toast.success(
          'Registration successful',
          `You're registered for "${result.event?.title}".`
        );
      }
      setEvents(getEvents());
      setRegistrations(getUserRegistrations(user.email));
    } else {
      toast.error('Registration error', result.message);
    }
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
            {user.role === 'admin' ? 'Campus Event Catalog' : 'Browse Events'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Explore {events.length} scheduled college events across campus.
          </p>
        </div>

        {user.role === 'admin' && (
          <Link to="/admin/events">
            <Button variant="primary">
              <PlusCircle className="h-4 w-4" />
              Manage Events
            </Button>
          </Link>
        )}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, venue, or organizer..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-indigo-100"
            />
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

      {/* Results */}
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
              isRegistered={registeredIds.has(event.id)}
              onRegisterToggle={
                user.role === 'student' ? handleAction : undefined
              }
              onViewDetails={(evt) => setSelectedEvent(evt)}
            />
          ))}
        </div>
      )}

      <EventDetailsModal
        event={selectedEvent}
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        isRegistered={
          selectedEvent ? registeredIds.has(selectedEvent.id) : false
        }
        onRegisterToggle={user.role === 'student' ? handleAction : undefined}
      />
    </div>
  );
}
