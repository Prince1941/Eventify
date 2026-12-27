import {
  Ban,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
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

const PASS_STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  used: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  revoked: 'bg-red-50 text-red-700 ring-1 ring-red-200',
};

/**
 * Interactive 3D flip ticket card.
 * Keeps the scannable QR code on a flat, high-contrast face when not flipped
 * and renders participant/team check-in roster on the reverse side.
 */
export default function DigitalEventPassCard({
  pass,
  compact = false,
  onOpenModal,
}) {
  const [isFlipped, setIsFlipped] = useState(false);

  if (!pass) return null;

  const isTeam = pass.registrationType === 'team';
  const primary = pass.participants?.[0];
  const displayHolder = isTeam
    ? pass.teamName || `${primary?.name || 'Team'}'s Team`
    : primary?.name || 'Registered Student';

  const qrString = pass.qrToken ? `EVTIFY-PASS:${pass.qrToken}` : '';
  const statusClass =
    PASS_STATUS_STYLES[pass.status] || PASS_STATUS_STYLES.active;

  return (
    <div className="perspective-1000 group">
      <div
        className={`preserve-3d grid transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isFlipped ? 'rotate-y-180' : ''
        }`}
      >
        {/* FRONT FACE: Ticket Details + Scannable QR Code */}
        <article
          aria-hidden={isFlipped}
          className={`backface-hidden col-start-1 row-start-1 flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md ${
            isFlipped ? 'pointer-events-none' : ''
          }`}
        >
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
                      Eventify Official Pass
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

            {/* Perforated Divider Aesthetic */}
            <div className="relative flex items-center justify-between border-b border-dashed border-slate-200 bg-slate-50/70 px-5 py-2 text-[11px] text-slate-500">
              <span className="font-mono font-semibold text-slate-700">
                Reg ID: {pass.registrationId}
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
                    Individual Pass
                  </>
                )}
              </span>
            </div>

            {/* Body */}
            <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0 space-y-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                    {isTeam ? 'Team Name' : 'Pass Holder'}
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
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                    <span className="truncate">
                      {pass.event?.venue || 'Campus Venue'}
                    </span>
                  </div>
                </div>

                <div className="inline-flex items-center gap-2 rounded-xl bg-slate-100/80 px-3 py-1.5 text-[11px] font-semibold text-slate-700">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    Check-in: {pass.checkedInCount}/{pass.participantCount}{' '}
                    verified
                  </span>
                </div>
              </div>

              {/* High-Contrast Flat Scannable QR Code */}
              <div className="flex flex-col items-center justify-center">
                {pass.status === 'active' && qrString ? (
                  <>
                    <QrCodeDisplay
                      value={qrString}
                      size={compact ? 124 : 148}
                      alt={`QR pass ${pass.passCode}`}
                    />
                    <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
                      <Lock className="h-3 w-3 text-emerald-600" />
                      Encrypted Entry Token
                    </span>
                  </>
                ) : pass.status === 'used' ? (
                  <div className="flex h-32 w-32 flex-col items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 text-center text-indigo-700">
                    <ShieldCheck className="mb-1.5 h-6 w-6" />
                    <p className="text-xs font-bold">Pass Used</p>
                    <p className="mt-0.5 text-[10px] text-indigo-600">
                      Check-in complete
                    </p>
                  </div>
                ) : (
                  <div className="flex h-32 w-32 flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/70 p-3 text-center text-red-700">
                    <Ban className="mb-1.5 h-6 w-6" />
                    <p className="text-xs font-bold">Pass Revoked</p>
                    <p className="mt-0.5 text-[10px] text-red-600">
                      No longer valid
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Front Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
            <button
              type="button"
              onClick={() => setIsFlipped(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RotateCw className="h-3.5 w-3.5 text-indigo-600" />
              Flip for Roster &amp; Details
            </button>

            {onOpenModal ? (
              <button
                type="button"
                onClick={() => onOpenModal(pass)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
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
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                <QrCode className="h-3.5 w-3.5 text-indigo-500" />
                Present QR at check-in desk
              </span>
            )}
          </div>
        </article>

        {/* BACK FACE: Roster, Individual Check-in Breakdown & Verification Specs */}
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
                  Pass Verification &amp; Roster
                </p>
                <h4 className="mt-0.5 text-sm font-bold text-white sm:text-base">
                  {pass.event?.title || 'Campus Event'}
                </h4>
              </div>
              <code className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs text-indigo-100">
                {pass.passCode}
              </code>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-indigo-200">
                <span className="font-semibold">
                  {isTeam ? 'Team Member Check-In Roster' : 'Participant Verification'}
                </span>
                <span>
                  {pass.checkedInCount}/{pass.participantCount} checked in
                </span>
              </div>

              {Array.isArray(pass.participants) &&
              pass.participants.length > 0 ? (
                <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                  {pass.participants.map((member, idx) => (
                    <div
                      key={`${member.email}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs backdrop-blur-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-white">
                          {member.name}
                          {member.isLeader && (
                            <span className="ml-1.5 rounded bg-indigo-400/25 px-1.5 py-0.5 text-[10px] font-bold text-indigo-100">
                              Leader
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[11px] text-indigo-200">
                          {member.usn || member.email}
                        </p>
                      </div>
                      {member.checkedIn ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          Checked In
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] font-medium text-indigo-300">
                          Pending Entry
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-white/5 p-3 text-xs text-indigo-200">
                  Participant details linked to {pass.registrationId}.
                </p>
              )}
            </div>

            <div className="mt-4 rounded-xl bg-white/5 p-3 text-[11px] text-indigo-200">
              <p className="font-semibold text-white">
                Security Notice
              </p>
              <p className="mt-0.5 leading-relaxed">
                This QR pass holds a cryptographic 256-bit entry token with zero personal info encoded inside the image. Verified server-side per event at the gate.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/20 px-5 py-3">
            <button
              type="button"
              onClick={() => setIsFlipped(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900 transition hover:bg-indigo-50"
            >
              <RotateCw className="h-3.5 w-3.5 text-indigo-600" />
              Flip Back to QR Pass
            </button>
            <span className="text-[11px] text-indigo-300">
              Reg ID: {pass.registrationId}
            </span>
          </div>
        </article>
      </div>
    </div>
  );
}
