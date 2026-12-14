import { PlusCircle, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import { useAuth } from '../context/AuthContext';
import {
  cancelRegistration,
  getEvents,
  getUserRegistrations,
  registerForEvent,
} from '../services/storage';

const CATEGORIES = ['All', 'Technical', 'Cultural', 'Workshop', 'Sports', 'Seminar'];

export default function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user.email)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const registeredIds = new Set(registrations.map((reg) => reg.eventId));

  const filteredEvents = events.filter((event) => {
    const matchesCategory =
      selectedCategory === 'All' || event.category === selectedCategory;
    const matchesQuery =
      event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.organizer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.venue.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  function handleAction(eventId) {
    if (user.role !== 'student') return;

    const isRegistered = registeredIds.has(eventId);
    const result = isRegistered
      ? cancelRegistration(eventId, user.email)
      : registerForEvent(eventId, user.email);

    if (result.success) {
      setEvents(getEvents());
      setRegistrations(getUserRegistrations(user.email));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {user.role === 'admin' ? 'All Campus Events' : 'Browse Events'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover upcoming technical, cultural, sports, and workshop events.
          </p>
        </div>

        {user.role === 'admin' && (
          <Link
            to="/admin/events"
            className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" />
            Manage Events
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events, venues, organizers..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pr-3 pl-9 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                selectedCategory === category
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No events match your current search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isRegistered={registeredIds.has(event.id)}
              onRegisterToggle={user.role === 'student' ? handleAction : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
