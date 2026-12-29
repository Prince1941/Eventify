import {
  Ban,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  MapPin,
  Printer,
  QrCode,
  RotateCw,
  ShieldCheck,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import QrCodeDisplay from './QrCodeDisplay';
import { useSceneCapabilities } from './three/useSceneCapabilities';

const PASS_STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  used: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  revoked: 'bg-red-50 text-red-700 ring-1 ring-red-200',
};

/**
 * Interactive 3D flip event ticket card.
 * - Front: Event name, date/venue, student/team details, registration & pass status.
 * - Back: Flat high-contrast scannable QR code (`EVTIFY-PASS:<token>`),
 *         Ticket/Registration reference, and check-in attendance instructions.
 * Includes an explicit flat accessible view (and auto-flat mode for reduced-motion).
 */
export default function DigitalEventPassCard({
  pass,
  compact = false,
  onOpenModal,
}) {
  const { prefersReducedMotion } = useSceneCapabilities();
  const [isFlipped, setIsFlipped] = useState(false);
  const [forceFlat, setForceFlat] = useState(false);

  if (!pass) return null;

  const isFlatMode = prefersReducedMotion || forceFlat;
  const isTeam = pass.registrationType === 'team';
  const primary = pass.participants?.[0];
  const displayHolder = isTeam
    ? pass.teamName || `${primary?.name || 'Team'}'s Team`
    : primary?.name || 'Registered Student';

  const qrString = pass.qrToken ? `EVTIFY-PASS:${pass.qrToken}` : '';
  const statusClass =
    PASS_STATUS_STYLES[pass.status] || PASS_STATUS_STYLES.active;

  const frontDetailsContent = (
    <>
      <div>
        {/* Branded Ticket Top Header */}
        <div className="relative bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-600 px-5 py-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 backdrop-blur-xs">
                <CalendarDays className="h-4 w-4 text-white" />
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-indigo-100 uppercase">
                  Eventify Digital Ticket
                </p>
                <code className="font-mono text-xs font-bold text-white">
                  {pass.passCode}
                </code>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold capitalize backdrop-blur-xs">
                {pass.registrationStatus}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${statusClass}`}
              >
                {pass.status}
              </span>
            </div>
          </div>

          <h3 className="mt-3 text-base font-bold leading-snug text-white sm:text-lg">
            {pass.event?.title || 'Campus Event'}
          </h3>
        </div>

        {/* Perforated Ticket Seam */}
        <div className="relative flex items-center justify-between border-b border-dashed border-slate-200 bg-slate-50/70 px-5 py-2 text-[11px] text-slate-500">
          <span className="font-mono font-semibold text-slate-700">
            Reg Ref: {pass.registrationId}
          </span>
          <span className="inline-flex items-center gap-1 font-medium capitalize">
            {isTeam ? (
              <>
                <Users className="h-3.5 w-3.5 text-indigo-600" />
                Team ({pass.participantCount})
              </>
            ) : (
              <>
                <User className="h-3.5 w-3.5 text-indigo-600" />
                Individual Ticket
              </>
            )}
          </span>
        </div>

        {/* Student / Event Details Body */}
        <div className="space-y-4 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                {isTeam ? 'Team Name' : 'Student Details'}
              </p>
              <p className="truncate text-sm font-bold text-slate-900">
                {displayHolder}
              </p>
              {isTeam && primary && (
                <p className="text-xs text-slate-500">
                  Leader: {primary.name}
                  {primary.usn ? ` • ${primary.usn}` : ''}
                </p>
              )}
              {!isTeam && primary && (
                <p className="text-xs text-slate-500">
                  {primary.usn ? `${primary.usn} • ` : ''}
                  {primary.department || primary.email}
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                  {pass.event?.date || 'TBA'}
                </span>
                <span className="text-slate-300">•</span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                  {pass.event?.time || 'TBA'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                <span className="truncate">
                  {pass.event?.venue || 'Campus Venue'}
                </span>
              </div>
            </div>
          </div>

          {Array.isArray(pass.participants) &&
            pass.participants.length > 0 &&
            isTeam && (
              <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>Team Check-In Status</span>
                  <span className="text-emerald-700">
                    {pass.checkedInCount}/{pass.participantCount} checked in
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {pass.participants.slice(0, 4).map((member, idx) => (
                    <span
                      key={`${member.email}-${idx}`}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        member.checkedIn
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          : 'bg-white text-slate-600 ring-1 ring-slate-200'
                      }`}
                    >
                      {member.name}
                    </span>
                  ))}
                  {pass.participants.length > 4 && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-slate-500 ring-1 ring-slate-200">
                      +{pass.participants.length - 4} more
                    </span>
                  )}
                </div>
              </div>
            )}

          {!isTeam && (
            <div className="inline-flex items-center gap-2 rounded-xl bg-slate-100/80 px-3 py-1.5 text-[11px] font-semibold text-slate-700">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                Attendance: {pass.checkedInCount}/{pass.participantCount}{' '}
                verified
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  );

  const qrBlock = (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
      {pass.status === 'active' && qrString ? (
        <>
          <QrCodeDisplay
            value={qrString}
            size={compact ? 132 : 156}
            alt={`Scannable QR pass ${pass.passCode}`}
          />
          <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
            <Lock className="h-3 w-3" />
            Ready for Gate Scan
          </span>
        </>
      ) : pass.status === 'used' ? (
        <div className="flex h-36 w-36 flex-col items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-center text-indigo-700">
          <ShieldCheck className="mb-1.5 h-6 w-6" />
          <p className="text-xs font-bold">Pass Used</p>
          <p className="mt-0.5 text-[10px] text-indigo-600">
            Check-in complete
          </p>
        </div>
      ) : (
        <div className="flex h-36 w-36 flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/70 p-3 text-center text-red-700">
          <Ban className="mb-1.5 h-6 w-6" />
          <p className="text-xs font-bold">Pass Revoked</p>
          <p className="mt-0.5 text-[10px] text-red-600">No longer valid</p>
        </div>
      )}
    </div>
  );

  if (isFlatMode) {
    return (
      <article className="card-elevated overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        {frontDetailsContent}

        <div className="border-t border-dashed border-slate-200 bg-slate-50/80 p-5">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {qrBlock}
            <div className="min-w-0 flex-1 space-y-2 text-xs text-slate-600">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-slate-900">
                  Attendance &amp; QR Instructions
                </p>
                <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 ring-1 ring-slate-200">
                  {pass.passCode}
                </code>
              </div>
              <p className="leading-relaxed">
                Present this QR code at the event check-in desk for{' '}
                <strong className="text-slate-800">{pass.event?.title}</strong>.
                Registration Ref: <span className="font-mono">{pass.registrationId}</span>.
              </p>
              <p className="text-[11px] text-slate-500">
                Cryptographic token verified server-side. Valid only for this
                event and registered participants.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-white px-5 py-3">
          {!prefersReducedMotion ? (
            <button
              type="button"
              onClick={() => setForceFlat(false)}
              className="btn-interactive inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Layers className="h-3.5 w-3.5 text-indigo-600" />
              Enable 3D Flip View
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-500">
              Accessible flat ticket view active
            </span>
          )}

          {onOpenModal && (
            <button
              type="button"
              onClick={() => onOpenModal(pass)}
              className="btn-interactive inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {compact ? (
                <>
                  <Ticket className="h-3.5 w-3.5" />
                  View / Download Pass
                </>
              ) : (
                <>
                  <Printer className="h-3.5 w-3.5" />
                  View &amp; Print / PDF
                </>
              )}
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className="perspective-1000 group">
      <div
        className={`preserve-3d grid transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isFlipped ? 'rotate-y-180' : ''
        }`}
      >
        {/* FRONT FACE: Event Name, Date & Venue, Student Details, Registration Status */}
        <article
          aria-hidden={isFlipped}
          className={`backface-hidden col-start-1 row-start-1 flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md ${
            isFlipped ? 'pointer-events-none' : ''
          }`}
        >
          {frontDetailsContent}

          {/* Front Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsFlipped(true)}
                className="btn-interactive inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-700"
              >
                <QrCode className="h-3.5 w-3.5" />
                Flip for QR Code
              </button>
              <button
                type="button"
                onClick={() => setForceFlat(true)}
                title="Switch to flat non-3D view"
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Flat View
              </button>
            </div>

            {onOpenModal && (
              <button
                type="button"
                onClick={() => onOpenModal(pass)}
                className="btn-interactive inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                {compact ? (
                  <>
                    <Ticket className="h-3.5 w-3.5" />
                    Print / PDF
                  </>
                ) : (
                  <>
                    <Printer className="h-3.5 w-3.5" />
                    View &amp; Print / PDF
                  </>
                )}
              </button>
            )}
          </div>
        </article>

        {/* BACK FACE: Actual Scannable QR Code, Ticket ID / Ref, Attendance Instructions */}
        <article
          aria-hidden={!isFlipped}
          className={`backface-hidden rotate-y-180 col-start-1 row-start-1 flex flex-col justify-between overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white shadow-md ${
            !isFlipped ? 'pointer-events-none' : ''
          }`}
        >
          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-indigo-300 uppercase">
                  Scan at Event Entry
                </p>
                <h4 className="mt-0.5 text-sm font-bold text-white sm:text-base">
                  {pass.event?.title || 'Campus Event'}
                </h4>
              </div>
              <div className="text-right">
                <code className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-indigo-100">
                  {pass.passCode}
                </code>
                <p className="mt-1 font-mono text-[10px] text-indigo-300">
                  Ref: {pass.registrationId}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
              <div className="shrink-0">{qrBlock}</div>

              <div className="min-w-0 flex-1 space-y-2.5 text-xs">
                <div className="rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                  <p className="font-semibold text-white">
                    Attendance Instructions
                  </p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-indigo-100">
                    <li>
                      Present this QR pass at {pass.event?.venue || 'the venue'}{' '}
                      check-in counter.
                    </li>
                    {isTeam && (
                      <li>
                        Each team member checks in individually ({pass.checkedInCount}/
                        {pass.participantCount} verified).
                      </li>
                    )}
                    <li>
                      Token is event-locked and validated server-side with zero
                      PII inside the QR.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/20 px-5 py-3">
            <button
              type="button"
              onClick={() => setIsFlipped(false)}
              className="btn-interactive inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900 hover:bg-indigo-50"
            >
              <RotateCw className="h-3.5 w-3.5 text-indigo-600" />
              Flip Back to Ticket Info
            </button>

            {onOpenModal && (
              <button
                type="button"
                onClick={() => onOpenModal(pass)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/30 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20 transition hover:bg-indigo-500/50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / PDF
              </button>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
