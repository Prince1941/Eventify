import {
  CalendarDays,
  ClipboardCheck,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import StatsCard from '../components/StatsCard';
import { useAuth } from '../context/AuthContext';
import {
  cancelRegistration,
  getEvents,
  getUserRegistrations,
  registerForEvent,
} from '../services/storage';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user.email)
  );
  const [feedback, setFeedback] = useState('');

  const registeredEventIds = new Set(registrations.map((reg) => reg.eventId));
  const totalAvailableSeats = events.reduce(
    (sum, evt) => sum + Math.max(0, evt.capacity - evt.registeredCount),
    0
  );

  function refreshData() {
    setEvents(getEvents());
    setRegistrations(getUserRegistrations(user.email));
  }

  function handleToggleRegistration(eventId) {
    const isRegistered = registeredEventIds.has(eventId);
    const result = isRegistered
      ? cancelRegistration(eventId, user.email)
      : registerForEvent(eventId, user.email);

    if (result.success) {
      setFeedback(
        isRegistered
          ? 'Registration cancelled.'
          : 'Successfully registered for the event!'
      );
      refreshData();
    } else {
      setFeedback(result.message);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {user.department} {user.year ? `• ${user.year}` : ''} — Explore and
            register for upcoming college events.
          </p>
        </div>

        <Link
          to="/events"
          className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:bg-indigo-700"
        >
          <Sparkles className="h-4 w-4" />
          Browse All Events
        </Link>
      </div>

      {feedback && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-800">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          title="Total Campus Events"
          value={events.length}
          subtitle="Scheduled this semester"
          icon={CalendarDays}
          variant="indigo"
          badge="Active"
        />
        <StatsCard
          title="My Registrations"
          value={registrations.length}
          subtitle="Confirmed event passes"
          icon={ClipboardCheck}
          variant="emerald"
        />
        <StatsCard
          title="Open Spots Remaining"
          value={totalAvailableSeats}
          subtitle="Across all campus events"
          icon={Ticket}
          variant="amber"
        />
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">
            Featured Upcoming Events
          </h2>
          <Link
            to="/student/registrations"
            className="text-sm font-semibold text-indigo-600 transition-colors hover:text-indigo-700 hover:underline"
          >
            View My Registrations
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {events.slice(0, 4).map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isRegistered={registeredEventIds.has(event.id)}
              onRegisterToggle={handleToggleRegistration}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
