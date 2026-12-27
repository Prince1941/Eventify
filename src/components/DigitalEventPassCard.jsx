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
  ShieldCheck,
  Ticket,
  User,
  Users,
} from 'lucide-react';
import QrCodeDisplay from './QrCodeDisplay';

const PASS_STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  used: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  revoked: 'bg-red-50 text-red-700 ring-1 ring-red-200',
};

export default function DigitalEventPassCard({
  pass,
  compact = false,
  onOpenModal,
}) {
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
    <article className="group overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-200 hover:shadow-md">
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
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span>{pass.event?.date || 'TBA'}</span>
              <span className="text-slate-300">•</span>
              <Clock className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span>{pass.event?.time || 'TBA'}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span className="truncate">{pass.event?.venue || 'Campus Venue'}</span>
            </div>
          </div>

          {/* Participant Summary / Team Roster */}
          {!compact && Array.isArray(pass.participants) && pass.participants.length > 0 && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>
                  {isTeam ? 'Registered Team Members' : 'Participant Details'}
                </span>
                <span>
                  {pass.checkedInCount}/{pass.participantCount} checked in
                </span>
              </div>
              <div className="space-y-1.5">
                {pass.participants.map((member, idx) => (
                  <div
                    key={`${member.email}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs ring-1 ring-slate-200/70"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-800">
                        {member.name}
                        {member.isLeader && (
                          <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            Leader
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {member.usn || member.email}
                      </p>
                    </div>
                    {member.checkedIn ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Checked In
                      </span>
                    ) : (
                      <span className="shrink-0 text-[10px] font-medium text-slate-400">
                        Pending Entry
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* QR Code Column */}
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
              <p className="mt-0.5 text-[10px] text-red-600">No longer valid</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      {onOpenModal && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <QrCode className="h-3.5 w-3.5 text-indigo-500" />
            Present QR at event check-in desk
          </span>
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
        </div>
      )}
    </article>
  );
}
