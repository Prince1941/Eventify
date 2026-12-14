import { Calendar, ClipboardCheck, MapPin, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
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
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Registrations</h1>
            <p className="mt-1 text-sm text-slate-600">
              Events you have registered for using your student account.
            </p>
          </div>
          <Link
            to="/events"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Find More Events
          </Link>
        </div>

        {registeredEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <h2 className="text-base font-semibold text-slate-800">
              No registrations yet
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Browse upcoming college events and register to see them listed here.
            </p>
            <Link
              to="/events"
              className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Browse Events
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {registeredEvents.map((event) => (
              <div
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    {event.category}
                  </span>
                  <h2 className="mt-2 text-base font-semibold text-slate-900">
                    {event.title}
                  </h2>
                  <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {event.date} • {event.time}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {event.venue}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCancel(event.id)}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 sm:self-center"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Cancel Registration
                </button>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
