import { Loader2, PlusCircle, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import FeaturedEventsCarousel from '../components/FeaturedEventsCarousel';
import RegistrationModal from '../components/RegistrationModal';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  cancelStudentRegistration,
  getAllEvents,
  getMyRegistrations,
  trackCategoryExploration,
} from '../services/eventService';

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
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [registerModalEvent, setRegisterModalEvent] = useState(null);
  const [toast, setToast] = useState(null);

  const refreshData = useCallback(async () => {
    try {
      setLoadError('');
      const [eventsList, myRegs] = await Promise.all([
        getAllEvents(),
        user?.role === 'student' ? getMyRegistrations(false) : Promise.resolve([]),
      ]);
      setEvents(eventsList);
      setRegistrations(myRegs);
    } catch (err) {
      setLoadError(err.message || 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    const id = setTimeout(refreshData, 0);
    return () => clearTimeout(id);
  }, [refreshData]);

  const registrationsByEventId = useMemo(
    () => new Map(registrations.map((reg) => [reg.eventId, reg])),
    [registrations]
  );

  const filteredEvents = events.filter((event) => {
    const matchesCategory =
      selectedCategory === 'All' || event.category === selectedCategory;
    const q = searchQuery.toLowerCase();
    const matchesQuery =
      event.title.toLowerCase().includes(q) ||
      event.organizer.toLowerCase().includes(q) ||
      event.venue.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  async function handleCancel(event) {
    if (user?.role !== 'student') return;
    const existing = registrationsByEventId.get(event.id);
    if (!existing) return;

    const result = await cancelStudentRegistration(existing.id);
    if (result.success) {
      await refreshData();
      setToast({
        type: 'info',
        title: 'Registration Cancelled',
        message: `Released seats for "${event.title}".`,
      });
    } else {
      setToast({
        type: 'error',
        title: 'Cancellation Failed',
        message: result.message,
      });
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
              onClick={() => {
                setSelectedCategory(category);
                if (user?.role === 'student' && category !== 'All') {
                  trackCategoryExploration(category).catch(() => {});
                }
              }}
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

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {!loading && events.length > 0 && (
        <FeaturedEventsCarousel
          events={events}
          registrationsByEventId={registrationsByEventId}
          userRole={user?.role}
          onRegisterClick={
            user.role === 'student'
              ? (evt) => setRegisterModalEvent(evt)
              : undefined
          }
        />
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading campus events...
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No events match your current search or filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((event) => {
            const activeReg = registrationsByEventId.get(event.id);
            return (
              <EventCard
                key={event.id}
                event={event}
                isRegistered={Boolean(activeReg)}
                registrationStatus={activeReg?.status}
                onRegisterClick={
                  user.role === 'student'
                    ? (evt) => setRegisterModalEvent(evt)
                    : undefined
                }
                onCancelClick={
                  user.role === 'student' ? handleCancel : undefined
                }
              />
            );
          })}
        </div>
      )}

      <RegistrationModal
        isOpen={Boolean(registerModalEvent)}
        event={registerModalEvent}
        user={user}
        onClose={() => setRegisterModalEvent(null)}
        onSuccess={async (registration) => {
          await refreshData();
          setToast({
            type: 'success',
            title: 'Registration Confirmed',
            message: `ID ${registration.id} submitted (${registration.participantCount} participant${registration.participantCount > 1 ? 's' : ''}).`,
          });
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
