import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Heart,
  Info,
  Loader2,
  MapPin,
  MessageSquarePlus,
  ShieldCheck,
  Star,
  Ticket,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import EventMediaBanner, { CATEGORY_STYLES } from '../components/EventMediaBanner';
import RegistrationModal from '../components/RegistrationModal';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  acceptWaitlistOffer,
  cancelStudentRegistration,
  createEventTeamRequest,
  declineWaitlistEntry,
  deleteTeamRequest,
  downloadEventIcs,
  getAvailableSeats,
  getEventById,
  getEventFeedbackSummary,
  getEventTeamRequests,
  getMyRegistrations,
  getMyWaitlist,
  toggleEventWishlist,
  trackCategoryExploration,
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
  const { user, refreshProfile } = useAuth();

  const [event, setEvent] = useState(null);
  const [registration, setRegistration] = useState(null);
  const [waitlistEntry, setWaitlistEntry] = useState(null);
  const [feedbackSummary, setFeedbackSummary] = useState(null);
  const [teamRequests, setTeamRequests] = useState([]);
  const [isWaitlistModalOpen, setIsWaitlistModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [teamPostType, setTeamPostType] = useState('looking_for_team');
  const [teamSkills, setTeamSkills] = useState('');
  const [teamMessage, setTeamMessage] = useState('');
  const [postingTeamReq, setPostingTeamReq] = useState(false);
  const [savedToWishlist, setSavedToWishlist] = useState(false);
  const [toast, setToast] = useState(null);

  const syncState = useCallback(async () => {
    try {
      const [evt, myRegs, requests, myWait, fbSum] = await Promise.all([
        getEventById(eventId).catch(() => null),
        user?.role === 'student'
          ? getMyRegistrations(false).catch(() => [])
          : Promise.resolve([]),
        user ? getEventTeamRequests(eventId).catch(() => []) : Promise.resolve([]),
        user?.role === 'student'
          ? getMyWaitlist().catch(() => [])
          : Promise.resolve([]),
        getEventFeedbackSummary(eventId).catch(() => null),
      ]);
      setEvent(evt);
      setRegistration(
        evt
          ? myRegs.find((r) => r.eventId === evt.id) || null
          : null
      );
      setWaitlistEntry(
        evt
          ? myWait.find(
              (w) =>
                w.eventId === evt.id && ['waiting', 'offered'].includes(w.status)
            ) || null
          : null
      );
      setFeedbackSummary(fbSum);
      setTeamRequests(Array.isArray(requests) ? requests : []);
      if (evt && user?.role === 'student') {
        const savedIds = Array.isArray(user?.savedEventIds)
          ? user.savedEventIds.map((id) => String(id))
          : [];
        setSavedToWishlist(savedIds.includes(String(evt._id || evt.id)));
        trackCategoryExploration(evt.category).catch(() => {});
      }
    } finally {
      setLoading(false);
    }
  }, [eventId, user]);

  useEffect(() => {
    const id = setTimeout(() => {
      setLoading(true);
      setToast(null);
      syncState();
    }, 0);
    return () => clearTimeout(id);
  }, [syncState]);

  async function handleConfirmCancel() {
    if (!event || !registration) return;

    const result = await cancelStudentRegistration(registration.id);
    await syncState();
    setConfirmCancelOpen(false);

    if (result.success) {
      setToast({
        type: 'info',
        title: 'Registration Cancelled',
        message: 'Your registration was cancelled and seats were released.',
      });
    } else {
      setToast({
        type: 'error',
        title: 'Cancellation Failed',
        message: result.message || 'Unable to cancel registration.',
      });
    }
  }

  async function handleCreateTeamRequest(e) {
    e.preventDefault();
    if (!teamMessage.trim() || postingTeamReq) return;
    setPostingTeamReq(true);
    try {
      await createEventTeamRequest(eventId, {
        requestType: teamPostType,
        skills: teamSkills,
        message: teamMessage,
      });
      setTeamMessage('');
      setTeamSkills('');
      await syncState();
      setToast({
        type: 'success',
        title: 'Posted to Team Finder',
        message: 'Other students can now reach out to team up with you.',
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Unable to Post',
        message: err.message || 'Please check your message.',
      });
    } finally {
      setPostingTeamReq(false);
    }
  }

  async function handleRemoveTeamRequest(requestId) {
    try {
      await deleteTeamRequest(requestId);
      await syncState();
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Unable to Remove',
        message: err.message,
      });
    }
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-2xl items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
        Loading event details...
      </div>
    );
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
  const activeParticipants = Number(event.registeredCount) || 0;
  const fillPercent = Math.min(
    100,
    Math.round((activeParticipants / totalCapacity) * 100)
  );

  const isClosed =
    event.status === 'Closed' ||
    event.status === 'Cancelled' ||
    event.status === 'Completed';
  const minRequired =
    event.registrationType === 'team'
      ? Math.max(2, Number(event.minTeamSize) || 2)
      : 1;
  const isFull = availableSeats < minRequired;
  const style = CATEGORY_STYLES[event.category] || CATEGORY_STYLES.Technical;

  let registrationStatusLabel = 'Open for Registration';
  let registrationStatusClass =
    'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';

  if (isRegistered) {
    registrationStatusLabel = `Registered (${registration.status})`;
    registrationStatusClass =
      'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200';
  } else if (isClosed) {
    registrationStatusLabel = `Registration ${event.status}`;
    registrationStatusClass =
      'bg-slate-100 text-slate-700 ring-1 ring-slate-200';
  } else if (availableSeats <= 0) {
    registrationStatusLabel = 'Capacity Full';
    registrationStatusClass = 'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
  } else if (isFull) {
    registrationStatusLabel = 'Insufficient Team Seats';
    registrationStatusClass = 'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
  }

  return (
    <div className="animate-page-enter space-y-6">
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
              Organized by{' '}
              <span className="font-semibold text-white">{event.organizer}</span>
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-slate-900">
              About This Event
            </h2>
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-slate-600">
              {event.description}
            </p>

            {event.registrationInstructions && (
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs text-indigo-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                <div>
                  <p className="font-semibold">Registration Instructions</p>
                  <p className="mt-1 leading-relaxed text-indigo-800">
                    {event.registrationInstructions}
                  </p>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Event Schedule &amp; Rules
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
                  <p className="text-xs font-medium text-slate-500">
                    Registration Format
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900 capitalize">
                    {event.registrationType === 'both'
                      ? `Individual or Team (${event.minTeamSize}–${event.maxTeamSize})`
                      : event.registrationType === 'team'
                        ? `Team (${event.minTeamSize}–${event.maxTeamSize} members)`
                        : 'Individual Only'}
                  </p>
                  {event.registrationDeadline && (
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Deadline: {event.registrationDeadline}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        <aside className="lg:col-span-1">
          <div className="sticky top-24 space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Registration Pass
              </h2>
              <div className="flex items-center gap-2">
                {isStudent && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await toggleEventWishlist(event.id);
                        setSavedToWishlist(Boolean(res.saved));
                        await refreshProfile();
                        setToast({
                          type: 'info',
                          title: res.saved
                            ? 'Saved to Wishlist'
                            : 'Removed from Wishlist',
                          message: res.saved
                            ? 'Added to your wishlist and recommendation signals.'
                            : 'Removed from your wishlist.',
                        });
                      } catch {
                        // Ignore error
                      }
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${
                      savedToWishlist
                        ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Heart
                      className={`h-3 w-3 ${savedToWishlist ? 'fill-rose-500 text-rose-500' : ''}`}
                    />
                    {savedToWishlist ? 'Saved' : 'Save'}
                  </button>
                )}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${registrationStatusClass}`}
                >
                  {registrationStatusLabel}
                </span>
              </div>
            </div>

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
                <span>{activeParticipants} participants registered</span>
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

            {isAdmin ? (
              <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900">
                <div className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-amber-700" />
                  Admin View Only
                </div>
                <p className="leading-relaxed text-amber-800">
                  Administrators can inspect event configuration and capacity,
                  but cannot submit student registrations.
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
                    Manage Registrations
                  </Link>
                </div>
              </div>
            ) : isStudent ? (
              <div className="space-y-3">
                {isRegistered ? (
                  <>
                    <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs text-emerald-900">
                      <p className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        Registration {registration.status}
                      </p>
                      <p className="text-emerald-800">
                        ID: <code className="font-bold">{registration.id}</code>
                      </p>
                      {registration.teamName && (
                        <p className="text-emerald-800">
                          Team: <strong>{registration.teamName}</strong> (
                          {registration.participantCount} members)
                        </p>
                      )}
                      <p className="text-emerald-700">
                        Submitted {formatTimestamp(registration.registeredAt)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setConfirmCancelOpen(true)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      <XCircle className="h-4 w-4" />
                      Cancel Registration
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
                  <button
                    type="button"
                    disabled
                    className="w-full cursor-not-allowed rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400"
                  >
                    Registration Closed
                  </button>
                ) : isFull ? (
                  waitlistEntry ? (
                    <div className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950">
                      <p className="font-bold">
                        {waitlistEntry.status === 'offered'
                          ? 'Seat Offer Available!'
                          : `On Waitlist — Queue Position #${waitlistEntry.position || 1}`}
                      </p>
                      <p className="text-indigo-800">
                        Code: <code>{waitlistEntry.waitlistCode}</code> •{' '}
                        {waitlistEntry.participantCount} participant(s)
                        {waitlistEntry.offerExpiresAt &&
                        waitlistEntry.status === 'offered'
                          ? ` • Expires ${new Date(waitlistEntry.offerExpiresAt).toLocaleString()}`
                          : ''}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {waitlistEntry.status === 'offered' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await acceptWaitlistOffer(waitlistEntry.id);
                                await syncState();
                                setToast({
                                  type: 'success',
                                  title: 'Offer Accepted',
                                  message:
                                    'Registration created from your waitlist offer.',
                                });
                              } catch (err) {
                                setToast({
                                  type: 'error',
                                  title: 'Offer Failed',
                                  message: err.message,
                                });
                              }
                            }}
                            className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Accept Seat Offer
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await declineWaitlistEntry(waitlistEntry.id);
                            await syncState();
                            setToast({
                              type: 'info',
                              title: 'Waitlist Updated',
                              message: 'Removed from waitlist.',
                            });
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {waitlistEntry.status === 'offered'
                            ? 'Decline'
                            : 'Leave'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsWaitlistModalOpen(true)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-600"
                    >
                      <Ticket className="h-4 w-4" />
                      Event Full — Join Waitlist
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsRegisterModalOpen(true)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-700 hover:to-violet-700 hover:shadow-md"
                  >
                    <Ticket className="h-4 w-4" />
                    Register for Event
                  </button>
                )}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() =>
                downloadEventIcs(
                  event.id,
                  event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
                )
              }
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5 text-indigo-600" />
              Add Event to Calendar (.ics)
            </button>

            {feedbackSummary && (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    Attendee Ratings
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                    <Star className="h-3.5 w-3.5 fill-amber-400" />
                    {feedbackSummary.averageRating || '—'} (
                    {feedbackSummary.totalReviews})
                  </span>
                </div>
                {isStudent && (
                  <Link
                    to="/student/feedback"
                    className="mt-1.5 inline-block font-semibold text-indigo-600 hover:underline"
                  >
                    Rate Attended Events →
                  </Link>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {event.registrationType !== 'individual' && (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Users className="h-5 w-5 text-indigo-600" />
                Teammate & Team Matching Board
              </h2>
              <p className="text-xs text-slate-500">
                Looking for teammates or an open team for {event.title}? Post a short note below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isStudent && (
                <Link
                  to="/student/find-team"
                  className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Open AI Find My Team →
                </Link>
              )}
              <span className="self-start rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                {teamRequests.length} active post(s)
              </span>
            </div>
          </div>

          {isStudent && (
            <form
              onSubmit={handleCreateTeamRequest}
              className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Post Type
                </label>
                <select
                  value={teamPostType}
                  onChange={(e) => setTeamPostType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                >
                  <option value="looking_for_team">Looking for a Team</option>
                  <option value="looking_for_members">Looking for Members</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={teamSkills}
                  onChange={(e) => setTeamSkills(e.target.value)}
                  placeholder="React, Node.js, UI Design, Python"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="sm:col-span-3">
                <textarea
                  rows={2}
                  required
                  minLength={10}
                  value={teamMessage}
                  onChange={(e) => setTeamMessage(e.target.value)}
                  placeholder="Introduce yourself, your role, and what teammates you need..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
                />
              </div>
              <div className="sm:col-span-3 flex justify-end">
                <button
                  type="submit"
                  disabled={postingTeamReq}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                  {postingTeamReq ? 'Posting...' : 'Post Team Request'}
                </button>
              </div>
            </form>
          )}

          {teamRequests.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {teamRequests.map((reqItem) => {
                const canDelete =
                  user?.role === 'admin' ||
                  reqItem.userId === user?.id ||
                  (reqItem.authorEmail &&
                    reqItem.authorEmail === user?.email?.toLowerCase());
                return (
                  <div
                    key={reqItem.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
                          {reqItem.requestType === 'looking_for_members'
                            ? 'Looking for Members'
                            : 'Looking for Team'}
                        </span>
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {reqItem.authorName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {reqItem.department || 'Campus Student'}
                          {reqItem.academicYear ? ` • ${reqItem.academicYear}` : ''}
                        </p>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTeamRequest(reqItem.id)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                          title="Delete post"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-700">
                      {reqItem.message}
                    </p>
                    {Array.isArray(reqItem.skills) && reqItem.skills.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {reqItem.skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <RegistrationModal
        isOpen={isRegisterModalOpen || isWaitlistModalOpen}
        mode={isWaitlistModalOpen ? 'waitlist' : 'register'}
        event={event}
        user={user}
        onClose={() => {
          setIsRegisterModalOpen(false);
          setIsWaitlistModalOpen(false);
        }}
        onSuccess={async (createdReg) => {
          const wasWaitlist = isWaitlistModalOpen;
          await syncState();
          setToast({
            type: 'success',
            title: wasWaitlist ? 'Waitlist Entry Confirmed' : 'Registration Submitted',
            message: wasWaitlist
              ? `Waitlist code ${createdReg.id} queued at position #${createdReg.position || 1}.`
              : `ID ${createdReg.id} created (${createdReg.participantCount} participant${createdReg.participantCount > 1 ? 's' : ''}).`,
          });
        }}
      />

      {confirmCancelOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">
              Cancel Registration?
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Cancel your registration for <strong>{event.title}</strong>?
              This will free up {registration?.participantCount || 1}{' '}
              participant seat(s).
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmCancelOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Keep Pass
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Yes, Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
