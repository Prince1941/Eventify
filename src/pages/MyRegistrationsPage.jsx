import {
  AlertTriangle,
  Award,
  Calendar,
  ClipboardCheck,
  Compass,
  Eye,
  Loader2,
  MapPin,
  QrCode,
  Users,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EventPassModal from '../components/EventPassModal';
import Toast from '../components/Toast';
import {
  acceptWaitlistOffer,
  cancelStudentRegistration,
  declineWaitlistEntry,
  getAllEvents,
  getMyCertificates,
  getMyRegistrations,
  getMyWaitlist,
  getRegistrationPass,
  isActiveRegistrationStatus,
} from '../services/eventService';

const STATUS_BADGES = {
  pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

function formatDate(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function MyRegistrationsPage() {
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [waitlist, setWaitlist] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [activePassModal, setActivePassModal] = useState(null);
  const [loadingPassId, setLoadingPassId] = useState('');
  const [toast, setToast] = useState(null);

  const refreshData = useCallback(async () => {
    try {
      setLoadError('');
      const [eventsList, myRegs, myCerts, myWait] = await Promise.all([
        getAllEvents(),
        getMyRegistrations(true),
        getMyCertificates().catch(() => []),
        getMyWaitlist().catch(() => []),
      ]);
      setEvents(eventsList);
      setRegistrations(myRegs);
      setCertificates(myCerts);
      setWaitlist(Array.isArray(myWait) ? myWait : []);
    } catch (err) {
      setLoadError(err.message || 'Unable to load your registrations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(refreshData, 0);
    return () => clearTimeout(id);
  }, [refreshData]);

  const eventsById = useMemo(
    () => new Map(events.map((item) => [item.id, item])),
    [events]
  );

  const enrichedRegistrations = useMemo(
    () =>
      registrations
        .map((reg) => {
          const event = reg.event || eventsById.get(reg.eventId);
          if (!event) return null;
          return { ...reg, event };
        })
        .filter(Boolean)
        .sort((a, b) =>
          String(b.registeredAt || '').localeCompare(String(a.registeredAt || ''))
        ),
    [registrations, eventsById]
  );

  const activeCount = enrichedRegistrations.filter((r) =>
    isActiveRegistrationStatus(r.status)
  ).length;

  async function handleConfirmCancel() {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      const result = await cancelStudentRegistration(cancelTarget.id);
      if (result.success) {
        await refreshData();
        setToast({
          type: 'info',
          title: 'Registration Cancelled',
          message: `Cancelled registration ${cancelTarget.id} for "${cancelTarget.event.title}".`,
        });
      } else {
        setToast({
          type: 'error',
          title: 'Cancellation Failed',
          message: result.message,
        });
      }
    } finally {
      setCancelling(false);
      setCancelTarget(null);
    }
  }

  async function handleViewPass(reg) {
    if (loadingPassId) return;
    setLoadingPassId(reg.id);
    try {
      const pass = await getRegistrationPass(reg.id);
      setActivePassModal(pass);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Pass Unavailable',
        message: err.message || 'Could not load digital pass.',
      });
    } finally {
      setLoadingPassId('');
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
            {activeCount} active registration(s) •{' '}
            {enrichedRegistrations.length} total record(s) in history.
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

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {waitlist.filter((w) => ['waiting', 'offered'].includes(w.status)).length >
        0 && (
        <section className="space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5">
          <h2 className="text-sm font-bold text-indigo-950">
            Active Waitlist Queue &amp; Seat Offers
          </h2>
          <div className="space-y-2.5">
            {waitlist
              .filter((w) => ['waiting', 'offered'].includes(w.status))
              .map((w) => (
                <div
                  key={w.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-100 bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold">
                        {w.waitlistCode}
                      </code>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          w.status === 'offered'
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                        }`}
                      >
                        {w.status === 'offered'
                          ? 'Seat Offered — Action Required'
                          : `Waiting (Position #${w.position || 1})`}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {w.event?.title || 'Event'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {w.registrationType} • {w.participantCount} participant(s)
                      {w.offerExpiresAt && w.status === 'offered'
                        ? ` • Offer expires ${new Date(w.offerExpiresAt).toLocaleString()}`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {w.status === 'offered' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await acceptWaitlistOffer(w.id);
                            await refreshData();
                            setToast({
                              type: 'success',
                              title: 'Waitlist Offer Accepted',
                              message:
                                'Your registration has been created cleanly.',
                            });
                          } catch (err) {
                            setToast({
                              type: 'error',
                              title: 'Offer Expired / Error',
                              message: err.message,
                            });
                          }
                        }}
                        className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Accept Seat Offer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await declineWaitlistEntry(w.id);
                        await refreshData();
                        setToast({
                          type: 'info',
                          title: 'Removed from Waitlist',
                          message: `Removed ${w.waitlistCode} from waitlist.`,
                        });
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      {w.status === 'offered' ? 'Decline' : 'Leave Waitlist'}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading your registrations...
        </div>
      ) : enrichedRegistrations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No registrations yet
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse upcoming college events and submit a registration form to
            see your passes here.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {enrichedRegistrations.map((reg) => {
            const isActive = isActiveRegistrationStatus(reg.status);
            const badgeStyle =
              STATUS_BADGES[reg.status] || STATUS_BADGES.pending;

            return (
              <div
                key={reg.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {reg.id}
                    </code>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeStyle}`}
                    >
                      {reg.status}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 capitalize">
                      {reg.registrationType}
                    </span>
                    {reg.teamName && (
                      <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
                        Team: {reg.teamName}
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/events/${reg.event.id || reg.eventId}`}
                    className="block text-base font-bold text-slate-900 hover:text-indigo-700 hover:underline"
                  >
                    {reg.event.title}
                  </Link>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      {reg.event.date} • {reg.event.time}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                      {reg.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-indigo-500" />
                      {reg.participantCount} participant(s)
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    Submitted on {formatDate(reg.registeredAt)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {reg.status === 'approved' && (
                    <button
                      type="button"
                      disabled={loadingPassId === reg.id}
                      onClick={() => handleViewPass(reg)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {loadingPassId === reg.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <QrCode className="h-3.5 w-3.5" />
                      )}
                      View Pass
                    </button>
                  )}
                  <Link
                    to={`/events/${reg.event.id || reg.eventId}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View Event
                  </Link>
                  {isActive && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(reg)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {certificates.length > 0 && (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">
                My Issued Certificates ({certificates.length})
              </h2>
            </div>
            <Link
              to="/student/certificates"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Preview &amp; Download PDF →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {certificates.map((cert) => (
              <div
                key={cert.id || cert.certificateCode}
                className="flex items-start justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4"
              >
                <div>
                  <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-200">
                    {cert.certificateCode}
                  </code>
                  <p className="mt-1.5 text-sm font-bold text-slate-900">
                    {cert.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Issued to {cert.recipientName} •{' '}
                    {cert.eventId?.title || 'Campus Event'}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Verified
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {cancelTarget && (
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
              Are you sure you want to cancel registration{' '}
              <code className="font-semibold">{cancelTarget.id}</code> for{' '}
              <strong>{cancelTarget.event.title}</strong>? This will free up{' '}
              {cancelTarget.participantCount} participant seat(s).
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Keep Pass
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancel}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {cancelling && <Loader2 className="h-4 w-4 animate-spin" />}
                Yes, Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <EventPassModal
        pass={activePassModal}
        onClose={() => setActivePassModal(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
