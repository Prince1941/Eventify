import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import EventMediaBanner, { CATEGORY_STYLES } from '../components/EventMediaBanner';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  cancelStudentRegistration,
  getAvailableSeats,
  getEventById,
  getStudentEventRegistration,
  registerStudentForEvent,
} from '../services/eventService';

function formatTimestamp(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function EventDetails() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [event, setEvent] = useState(() => getEventById(eventId));
  const [registration, setRegistration] = useState(() =>
    user?.role === 'student'
      ? getStudentEventRegistration(eventId, user.email)
      : null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    setEvent(getEventById(eventId));
    setRegistration(
      user?.role === 'student'
        ? getStudentEventRegistration(eventId, user.email)
        : null
    );
    setFeedback(null);
    setToast(null);
  }, [eventId, user]);

  function syncState() {
    setEvent(getEventById(eventId));
    setRegistration(
      user?.role === 'student'
        ? getStudentEventRegistration(eventId, user.email)
        : null
    );
  }

  function handleRegister() {
    if (!event || isSubmitting) return;
    setIsSubmitting(true);
    setFeedback(null);

    const result = registerStudentForEvent(event.id, user);
    syncState();

    if (result.success) {
      const msg = `You are confirmed for "${event.title}"! Your pass is saved in My Registrations.`;
      setFeedback({ type: 'success', message: msg });
      setToast({
        type: 'success',
        title: 'Registration Confirmed',
        message: `Your seat for "${event.title}" is reserved.`,
      });
    } else {
      const msg = result.message || 'Unable to complete registration.';
      setFeedback({ type: 'error', message: msg });
      setToast({ type: 'error', title: 'Registration Failed', message: msg });
    }

    setIsSubmitting(false);
  }

  function handleCancelRegistration() {
    if (!event || isSubmitting) return;
    setIsSubmitting(true);
    setFeedback(null);

    const result = cancelStudentRegistration(event.id, user);
    syncState();

    if (result.success) {
      const msg =
        'Your registration has been cancelled and your seat was released.';
      setFeedback({ type: 'info', message: msg });
      setToast({
        type: 'info',
        title: 'Registration Cancelled',
        message: 'Your seat has been released.',
      });
    } else {
      const msg = result.message || 'Unable to cancel registration.';
      setFeedback({ type: 'error', message: msg });
      setToast({ type: 'error', title: 'Cancellation Failed', message: msg });
    }

    setIsSubmitting(false);
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
        <CalendarDays className="mx-auto h-12 w-12 text-slate-300" />
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          Event Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The event you are looking for may have been removed or the link is
          invalid.
        </p>
        <Link
          to="/events"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>
      </div>
    );
  }

  const isAdmin = user?.role === 'admin';
  const isStudent = user?.role === 'student';
  const isRegistered = Boolean(registration);
  const availableSeats = getAvailableSeats(event);
  const totalCapacity = Math.max(1, Number(event.capacity) || 1);
  const activeRegistrations = Number(event.registeredCount) || 0;
  const fillPercent = Math.min(
    100,
    Math.round((activeRegistrations / totalCapacity) * 100)
  );

  const isClosed =
    event.status === 'Closed' ||
    event.status === 'Cancelled' ||
    event.status === 'Completed';
  const isFull = availableSeats <= 0;
  const style = CATEGORY_STYLES[event.category] || CATEGORY_STYLES.Technical;

  let registrationStatusLabel = 'Open for Registration';
  let registrationStatusClass =
    'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';

  if (isRegistered) {
    registrationStatusLabel = 'Registered';
    registrationStatusClass =
      'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200';
  } else if (isClosed) {
    registrationStatusLabel = `Registration ${event.status}`;
    registrationStatusClass =
      'bg-slate-100 text-slate-700 ring-1 ring-slate-200';
  } else if (isFull) {
    registrationStatusLabel = 'Capacity Full';
    registrationStatusClass = 'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
  }

  return (
    <div className="animate-page-enter space-y-6">
      {/* Top Breadcrumb / Back Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <Link
          to="/events"
          className="text-sm font-semibold text-indigo-600 transition hover:text-indigo-700 hover:underline"
        >
          Browse All Campus Events →
        </Link>
      </div>

      {/* Hero Banner */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="relative">
          <EventMediaBanner
            image={event.image}
            title={event.title}
            category={event.category}
            className="h-72 w-full sm:h-96"
            iconSize="h-16 w-16"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/25 to-transparent" />

          <div className="absolute right-0 bottom-0 left-0 p-6 text-white sm:p-8">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur-xs ${style.badge}`}
              >
                {event.category}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur-xs ${registrationStatusClass}`}
              >
                {registrationStatusLabel}
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
              {event.title}
            </h1>
            <p className="mt-2 text-sm text-white/85">
              Organized by <span className="font-semibold text-white">{event.organizer}</span>
            </p>
          </div>
        </div>
      </section>

      {/* Main Content + Booking Sidebar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Event Information */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-slate-900">
              About This Event
            </h2>
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-slate-600">
              {event.description}
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Event Schedule & Venue
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Event Date</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {event.date}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Event Time</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {event.time}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                  <MapPin className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">Venue</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {event.venue}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">Organizer</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {event.organizer}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Sticky Registration / Booking Card */}
        <aside className="lg:col-span-1">
          <div className="sticky top-24 space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Registration Pass
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${registrationStatusClass}`}
              >
                {registrationStatusLabel}
              </span>
            </div>

            {/* Capacity & Seat Metrics */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <Users className="h-3.5 w-3.5 text-indigo-500" />
                  Total Capacity
                </p>
                <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  {event.capacity}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      availableSeats === 0
                        ? 'bg-red-500'
                        : availableSeats <= 10
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                  />
                  Available Seats
                </p>
                <p
                  className={`mt-1 text-2xl font-bold tracking-tight ${
                    availableSeats === 0
                      ? 'text-red-600'
                      : availableSeats <= 10
                        ? 'text-amber-600'
                        : 'text-emerald-600'
                  }`}
                >
                  {availableSeats}
                </p>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs text-slate-500">
                <span>{activeRegistrations} registered</span>
                <span className="font-semibold text-slate-700">
                  {fillPercent}% full
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    fillPercent >= 90
                      ? 'bg-amber-500'
                      : 'bg-gradient-to-r from-indigo-600 to-violet-600'
                  }`}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            </div>

            {/* Feedback Banner */}
            {feedback && (
              <div
                className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : feedback.type === 'error'
                      ? 'border-red-200 bg-red-50 text-red-800'
                      : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : feedback.type === 'error' ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            {/* Role-based Action Area */}
            {isAdmin ? (
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900">
                <div className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-amber-700" />
                  Admin View Only
                </div>
                <p className="leading-relaxed text-amber-800">
                  Administrators can inspect event details and capacity, but
                  cannot register as students.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    to="/admin/events"
                    className="rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-800"
                  >
                    Manage Events
                  </Link>
                  <Link
                    to="/admin/registrations"
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                  >
                    View Sign-ups
                  </Link>
                </div>
              </div>
            ) : isStudent ? (
              <div className="space-y-3">
                {isRegistered ? (
                  <>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-900">
                      <p className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        Confirmed Registration
                      </p>
                      <p className="mt-1 text-emerald-700">
                        Registered on {formatTimestamp(registration.registeredAt)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleCancelRegistration}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <XCircle className="h-4 w-4" />
                      {isSubmitting ? 'Cancelling...' : 'Cancel Registration'}
                    </button>

                    <Link
                      to="/student/registrations"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Go to My Registrations
                    </Link>
                  </>
                ) : isClosed ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled
                      className="w-full cursor-not-allowed rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400"
                    >
                      Registration Closed
                    </button>
                    <p className="text-center text-xs text-slate-500">
                      Registration is currently unavailable for this event (
                      {event.status}).
                    </p>
                  </div>
                ) : isFull ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled
                      className="w-full cursor-not-allowed rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400"
                    >
                      Event Full
                    </button>
                    <p className="text-center text-xs text-amber-700">
                      All {event.capacity} seats have been claimed. Check back
                      later if a spot opens up.
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleRegister}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-700 hover:to-violet-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Ticket className="h-4 w-4" />
                    {isSubmitting ? 'Registering...' : 'Register for Event'}
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
