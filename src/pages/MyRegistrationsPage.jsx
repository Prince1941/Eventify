import { ClipboardCheck, Compass } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import { useAuth } from '../context/AuthContext';
import {
  cancelRegistration,
  getEvents,
  getUserRegistrations,
} from '../services/storage';

export default function MyRegistrationsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user.email)
  );

  const registeredEvents = registrations
    .map((reg) => {
      const event = events.find((item) => item.id === reg.eventId);
      return event ? { ...event, registeredAt: reg.registeredAt } : null;
    })
    .filter(Boolean);

  function handleCancel(eventId) {
    const result = cancelRegistration(eventId, user.email);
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
            My Registrations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Events you have registered for ({registeredEvents.length} total).
          </p>
        </div>

        <Link
          to="/events"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
        >
          <Compass className="h-4 w-4" />
          Browse More Events
        </Link>
      </div>

      {registeredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No registrations yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse upcoming college events and register to see them listed here.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {registeredEvents.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isRegistered
              onRegisterToggle={handleCancel}
            />
          ))}
        </div>
      )}
    </div>
  );
}
