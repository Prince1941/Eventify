import { ClipboardCheck, Compass } from 'lucide-react';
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
} from '../services/storage';

export default function MyRegistrationsPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user.email)
  );
  const [selectedEvent, setSelectedEvent] = useState(null);

  const registeredEvents = registrations
    .map((reg) => {
      const event = events.find((item) => item.id === reg.eventId);
      return event ? { ...event, registeredAt: reg.registeredAt } : null;
    })
    .filter(Boolean);

  function handleCancel(eventId) {
    const result = cancelRegistration(eventId, user.email);
    if (result.success) {
      toast.info(
        'Registration cancelled',
        `Your pass for "${result.event?.title}" was cancelled.`
      );
      setEvents(getEvents());
      setRegistrations(getUserRegistrations(user.email));
    } else {
      toast.error('Cancellation failed', result.message);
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
            You are currently confirmed for {registeredEvents.length} campus{' '}
            {registeredEvents.length === 1 ? 'event' : 'events'}.
          </p>
        </div>

        <Link to="/events">
          <Button variant="outline">
            <Compass className="h-4 w-4" />
            Browse More Events
          </Button>
        </Link>
      </div>

      {registeredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No registrations yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse upcoming college events and reserve your seat to see them
            listed here.
          </p>
          <Link to="/events" className="mt-5 inline-block">
            <Button variant="primary">Browse Events</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {registeredEvents.map((event, idx) => (
            <EventCard
              key={event.id}
              index={idx}
              event={event}
              isRegistered
              onRegisterToggle={handleCancel}
              onViewDetails={(evt) => setSelectedEvent(evt)}
            />
          ))}
        </div>
      )}

      <EventDetailsModal
        event={selectedEvent}
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        isRegistered
        onRegisterToggle={handleCancel}
      />
    </div>
  );
}
