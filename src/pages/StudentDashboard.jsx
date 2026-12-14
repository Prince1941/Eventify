import { Calendar, CheckCircle2, Clock, MapPin, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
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
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Welcome back, {user.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {user.department} {user.year ? `• ${user.year}` : ''} — Explore and
              register for upcoming college events.
            </p>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            <Sparkles className="h-4 w-4" />
            Browse All Events
          </Link>
        </div>

        {feedback && (
          <div className="mb-6 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
            {feedback}
          </div>
        )}

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-sm font-medium text-slate-500">Total Campus Events</p>
            <p className="mt-2 text-3xl font-bold text-slate-900">{events.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-sm font-medium text-slate-500">My Registrations</p>
            <p className="mt-2 text-3xl font-bold text-indigo-600">
              {registrations.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-sm font-medium text-slate-500">Student Role</p>
            <p className="mt-2 text-lg font-semibold text-emerald-700 capitalize">
              {user.role} Portal
            </p>
          </div>
        </div>

        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Featured Upcoming Events
            </h2>
            <Link
              to="/student/registrations"
              className="text-sm font-medium text-indigo-600 hover:underline"
            >
              View My Registrations
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {events.slice(0, 4).map((event) => {
              const isRegistered = registeredEventIds.has(event.id);
              return (
                <div
                  key={event.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {event.category}
                      </span>
                      <span className="text-xs text-slate-500">
                        {event.registeredCount} / {event.capacity} registered
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-slate-900">
                      {event.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-slate-600">
                      {event.description}
                    </p>

                    <div className="mt-4 space-y-1.5 text-xs text-slate-500">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>{event.date}</span>
                        <Clock className="ml-2 h-3.5 w-3.5" />
                        <span>{event.time}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5" />
                        <span>{event.venue}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-xs font-medium text-slate-500">
                      By {event.organizer}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleRegistration(event.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                        isRegistered
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      {isRegistered && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {isRegistered ? 'Registered (Cancel)' : 'Register Now'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
