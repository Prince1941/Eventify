import { CalendarCheck2, ClipboardCheck, Compass, Ticket } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import StatsCard from '../components/StatsCard';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  cancelStudentRegistration,
  getAllEvents,
} from '../services/eventService';
import { getUserRegistrations } from '../services/storage';

function formatRegistrationDate(isoString) {
  if (!isoString) return 'Recently';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function MyRegistrations() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getAllEvents());
  const [registrations, setRegistrations] = useState(() =>
    getUserRegistrations(user?.email)
  );
  const [cancelTarget, setCancelTarget] = useState(null);

  const eventsById = useMemo(
    () => new Map(events.map((evt) => [evt.id, evt])),
    [events]
  );

  // Filter out deleted or cancelled events so only active valid passes display
  const registeredEvents = useMemo(
    () =>
      registrations
        .map((reg) => {
          const event = eventsById.get(reg.eventId);
          if (!event || event.status === 'Cancelled') return null;
          return {
            ...event,
            registrationId: reg.id,
            registeredAt: reg.registeredAt,
            registrationStatus: reg.status || 'Confirmed',
          };
        })
        .filter(Boolean)
        .sort((a, b) =>
          String(b.registeredAt || '').localeCompare(String(a.registeredAt || ''))
        ),
    [registrations, eventsById]
  );

  const upcomingCount = useMemo(
    () =>
      registeredEvents.filter(
        (evt) => evt.status !== 'Completed' && evt.status !== 'Closed'
      ).length,
    [registeredEvents]
  );

  const uniqueCategories = useMemo(
    () => new Set(registeredEvents.map((evt) => evt.category)).size,
    [registeredEvents]
  );

  function handleConfirmCancel() {
    if (!cancelTarget) return;

    const result = cancelStudentRegistration(cancelTarget.id, user);
    if (result.success) {
      toast.success(
        'Registration cancelled',
        `Your registration for "${cancelTarget.title}" was cancelled and your seat was released.`
      );
      setEvents(getAllEvents());
      setRegistrations(getUserRegistrations(user?.email));
    } else {
      toast.error('Cancellation failed', result.message);
    }
    setCancelTarget(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Registrations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your confirmed campus event passes ({registeredEvents.length}{' '}
            active).
          </p>
        </div>

        <Link to="/events">
          <Button variant="outline">
            <Compass className="h-4 w-4" />
            Browse More Events
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          index={0}
          title="Confirmed Passes"
          value={registeredEvents.length}
          subtitle={`For ${user?.name}`}
          icon={ClipboardCheck}
          variant="emerald"
          badge="Active"
        />
        <StatsCard
          index={1}
          title="Upcoming Events"
          value={upcomingCount}
          subtitle="Scheduled ahead"
          icon={CalendarCheck2}
          variant="indigo"
        />
        <StatsCard
          index={2}
          title="Categories Joined"
          value={uniqueCategories}
          subtitle="Across campus clubs"
          icon={Ticket}
          variant="violet"
        />
      </div>

      {registeredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No active registrations yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse upcoming college events and reserve your seat to see your
            passes listed here.
          </p>
          <Link to="/events" className="mt-5 inline-block">
            <Button variant="primary">Browse Events</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {registeredEvents.map((event, idx) => (
            <EventCard
              key={event.id}
              index={idx}
              event={event}
              isRegistered
              registrationInfo={{
                status: event.registrationStatus,
                registeredAt: formatRegistrationDate(event.registeredAt),
              }}
              onRegisterToggle={(evt) => setCancelTarget(evt)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        title="Cancel Registration?"
        message={`Are you sure you want to cancel your registration for "${cancelTarget?.title}"? Your seat will be released immediately.`}
        confirmLabel="Yes, Cancel Registration"
        cancelLabel="Keep Registration"
      />
    </div>
  );
}
