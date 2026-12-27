import {
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Hash,
  Mail,
  Phone,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  User,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect } from 'react';

const STATUS_BADGES = {
  pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

function ParticipantDetailCard({ title, participant, highlight = false }) {
  if (!participant) return null;
  return (
    <div
      className={`rounded-2xl border p-4 ${
        highlight
          ? 'border-indigo-200 bg-indigo-50/35'
          : 'border-slate-200/90 bg-white'
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <span className="text-xs font-bold text-slate-900">{title}</span>
        {participant.usn && (
          <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
            {participant.usn}
          </code>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
        <div className="flex items-center gap-2 text-slate-700">
          <User className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span>
            <span className="text-slate-400">Name:</span>{' '}
            <strong className="text-slate-900">{participant.name || '—'}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 text-slate-700">
          <Mail className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span className="truncate">
            <span className="text-slate-400">Email:</span>{' '}
            <strong className="text-slate-900">
              {participant.email || '—'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2 text-slate-700">
          <Phone className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span>
            <span className="text-slate-400">Phone:</span>{' '}
            <strong className="text-slate-900">
              {participant.phone || '—'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2 text-slate-700">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span>
            <span className="text-slate-400">USN:</span>{' '}
            <strong className="text-slate-900">{participant.usn || '—'}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 text-slate-700">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span>
            <span className="text-slate-400">Department:</span>{' '}
            <strong className="text-slate-900">
              {participant.department || '—'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2 text-slate-700">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span>
            <span className="text-slate-400">Year:</span>{' '}
            <strong className="text-slate-900">
              {participant.academicYear || '—'}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-2 text-slate-700 sm:col-span-2">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
          <span>
            <span className="text-slate-400">College:</span>{' '}
            <strong className="text-slate-900">
              {participant.college || '—'}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}

export default function RegistrationDetailsModal({
  registration,
  eventTitle,
  eventCategory,
  eventDate,
  onClose,
  onStatusAction,
  onRevokePass,
  onReissuePass,
  formatDate,
}) {
  useEffect(() => {
    if (!registration) return undefined;
    function handleEsc(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleEsc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [registration, onClose]);

  if (!registration) return null;

  const isTeam = registration.registrationType === 'team';
  const statusBadge =
    STATUS_BADGES[registration.status] || STATUS_BADGES.pending;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-details-title"
    >
      <div className="animate-modal-enter flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <code className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-indigo-700 ring-1 ring-slate-200">
                <Hash className="h-3 w-3" />
                {registration.id}
              </code>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${statusBadge}`}
              >
                {registration.status}
              </span>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 capitalize">
                {registration.registrationType}
              </span>
            </div>
            <h2
              id="reg-details-title"
              className="mt-1.5 text-lg font-bold text-slate-900"
            >
              {isTeam
                ? `Team: ${registration.teamName || 'Unnamed Team'}`
                : registration.participant?.name || registration.studentName}
            </h2>
            <p className="text-xs text-slate-500">
              {eventTitle} • {eventCategory} ({eventDate})
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close registration details"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Summary Info */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
            <div>
              <p className="text-slate-400">Event Name</p>
              <p className="mt-0.5 font-semibold text-slate-900">{eventTitle}</p>
            </div>
            <div>
              <p className="text-slate-400">Participants</p>
              <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-indigo-700">
                <Users className="h-3.5 w-3.5" />
                {registration.participantCount} participant(s)
              </p>
            </div>
            <div>
              <p className="text-slate-400">Registration Date</p>
              <p className="mt-0.5 inline-flex items-center gap-1 font-semibold text-slate-900">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {formatDate(registration.registeredAt)}
              </p>
            </div>
            {isTeam && registration.teamDescription && (
              <div className="sm:col-span-3">
                <p className="text-slate-400">Team Description</p>
                <p className="mt-0.5 text-slate-700">
                  {registration.teamDescription}
                </p>
              </div>
            )}
          </div>

          {/* Digital Event Pass Status Summary */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <QrCode className="h-4 w-4" />
              </div>
              <div className="text-xs">
                <p className="font-bold text-slate-900">
                  Digital Event Pass:{' '}
                  <span className="capitalize text-indigo-700">
                    {registration.passSummary
                      ? `${registration.passSummary.passCode} (${registration.passSummary.status})`
                      : registration.status === 'approved'
                        ? 'Pending issuance'
                        : 'Not issued (requires approval)'}
                  </span>
                </p>
                {registration.passSummary && (
                  <p className="mt-0.5 text-slate-600">
                    Check-in progress:{' '}
                    {registration.passSummary.checkedInCount || 0}/
                    {registration.passSummary.totalParticipants ||
                      registration.participantCount}{' '}
                    participant(s)
                    {registration.passSummary.revokedReason
                      ? ` • Reason: ${registration.passSummary.revokedReason}`
                      : ''}
                  </p>
                )}
              </div>
            </div>

            {registration.status === 'approved' && (
              <div className="flex shrink-0 flex-wrap gap-2">
                {onReissuePass && (
                  <button
                    type="button"
                    onClick={() => onReissuePass(registration)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Reissue Pass
                  </button>
                )}
                {onRevokePass &&
                  registration.passSummary?.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onRevokePass(registration)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      Revoke Pass
                    </button>
                  )}
              </div>
            )}
          </div>

          {isTeam ? (
            <>
              <div className="space-y-3">
                <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                  Team Leader
                </h3>
                <ParticipantDetailCard
                  title="Team Leader (Participant 1)"
                  participant={registration.teamLeader}
                  highlight
                />
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                  All Team Members ({registration.members?.length || 0})
                </h3>
                {!registration.members || registration.members.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                    No additional team members listed.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {registration.members.map((member, idx) => (
                      <ParticipantDetailCard
                        key={`${registration.id}-m-${idx}`}
                        title={`Member ${idx + 2}`}
                        participant={member}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <h3 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                Participant Details
              </h3>
              <ParticipantDetailCard
                title="Individual Participant"
                participant={registration.participant}
                highlight
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex flex-wrap gap-2">
            {registration.status !== 'approved' && (
              <button
                type="button"
                onClick={() => onStatusAction(registration, 'approved')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve
              </button>
            )}
            {registration.status !== 'pending' && (
              <button
                type="button"
                onClick={() => onStatusAction(registration, 'pending')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Mark Pending
              </button>
            )}
            {registration.status !== 'rejected' && (
              <button
                type="button"
                onClick={() => onStatusAction(registration, 'rejected')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
              >
                <XCircle className="h-3.5 w-3.5" />
                Reject
              </button>
            )}
            {registration.status !== 'cancelled' && (
              <button
                type="button"
                onClick={() => onStatusAction(registration, 'cancelled')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Cancel Registration
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
