import {
  Ban,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  MapPin,
  Printer,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect } from 'react';
import QrCodeDisplay from './QrCodeDisplay';

export default function EventPassModal({ pass, onClose }) {
  useEffect(() => {
    if (!pass) return undefined;
    function handleEsc(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleEsc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [pass, onClose]);

  if (!pass) return null;

  const isTeam = pass.registrationType === 'team';
  const primary = pass.participants?.[0];
  const displayHolder = isTeam
    ? pass.teamName || `${primary?.name || 'Team'}'s Team`
    : primary?.name || 'Registered Student';
  const qrString = pass.qrToken ? `EVTIFY-PASS:${pass.qrToken}` : '';

  function handlePrintOrPdf() {
    document.body.classList.add('printing-pass');
    const cleanup = () => {
      document.body.classList.remove('printing-pass');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  }

  async function handleDownloadQrPng() {
    if (!qrString) return;
    try {
      const dataUrl = await QRCode.toDataURL(qrString, {
        width: 512,
        margin: 2,
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${pass.passCode || 'eventify-pass'}-qr.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Ignore QR download errors
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-pass-modal-title"
    >
      <div className="animate-modal-enter flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Toolbar (hidden when printing) */}
        <div className="no-print flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3.5">
          <div>
            <h2
              id="event-pass-modal-title"
              className="text-sm font-bold text-slate-900 sm:text-base"
            >
              Digital Event Entry Pass
            </h2>
            <p className="text-xs text-slate-500">
              {pass.passCode} • {pass.registrationId}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {qrString && (
              <button
                type="button"
                onClick={handleDownloadQrPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                QR PNG
              </button>
            )}
            <button
              type="button"
              onClick={handlePrintOrPdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close pass modal"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Digital Ticket Content */}
        <div
          id="printable-event-pass"
          className="flex-1 overflow-y-auto bg-slate-50/40 p-5 sm:p-6"
        >
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {/* Branded Banner */}
            <div className="bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-600 px-6 py-5 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
                    <CalendarDays className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-indigo-100 uppercase">
                      Eventify — Official Campus Entry Pass
                    </p>
                    <p className="font-mono text-sm font-bold">{pass.passCode}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold capitalize">
                    Registration: {pass.registrationStatus}
                  </span>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-indigo-700 capitalize">
                    Pass: {pass.status}
                  </span>
                </div>
              </div>

              <h3 className="mt-4 text-xl font-bold text-white">
                {pass.event?.title}
              </h3>
              <p className="mt-1 text-xs text-indigo-100">
                Organized by {pass.event?.organizer || 'Campus Committee'}
              </p>
            </div>

            {/* Ticket Details & QR Code */}
            <div className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      {isTeam ? 'Team Name' : 'Participant'}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {displayHolder}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Registration ID
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-slate-900">
                      {pass.registrationId}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-700">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-indigo-600" />
                    <span className="font-medium">
                      {pass.event?.date || 'TBA'}
                    </span>
                    <span className="text-slate-300">•</span>
                    <Clock className="h-4 w-4 text-indigo-600" />
                    <span className="font-medium">
                      {pass.event?.time || 'TBA'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-indigo-600" />
                    <span className="font-medium">
                      {pass.event?.venue || 'Campus Venue'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isTeam ? (
                      <Users className="h-4 w-4 text-indigo-600" />
                    ) : (
                      <User className="h-4 w-4 text-indigo-600" />
                    )}
                    <span className="font-medium capitalize">
                      {pass.registrationType} Entry ({pass.participantCount}{' '}
                      participant{pass.participantCount > 1 ? 's' : ''})
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                {pass.status === 'active' && qrString ? (
                  <>
                    <QrCodeDisplay
                      value={qrString}
                      size={168}
                      alt={`QR Code for ${pass.passCode}`}
                    />
                    <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <Lock className="h-3 w-3" />
                      Verified Cryptographic Pass
                    </p>
                  </>
                ) : pass.status === 'used' ? (
                  <div className="flex h-40 w-40 flex-col items-center justify-center text-center text-indigo-700">
                    <ShieldCheck className="mb-2 h-8 w-8" />
                    <p className="text-sm font-bold">Pass Used</p>
                    <p className="mt-1 text-xs text-indigo-600">
                      Entry already verified
                    </p>
                  </div>
                ) : (
                  <div className="flex h-40 w-40 flex-col items-center justify-center text-center text-red-700">
                    <Ban className="mb-2 h-8 w-8" />
                    <p className="text-sm font-bold">Pass Revoked</p>
                    <p className="mt-1 text-xs text-red-600">
                      {pass.revokedReason || 'Inactive pass'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Full Participant / Team Members Table */}
            {Array.isArray(pass.participants) &&
              pass.participants.length > 0 && (
                <div className="border-t border-slate-200 bg-slate-50/60 px-6 py-4">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h4 className="text-xs font-bold tracking-wider text-slate-600 uppercase">
                      {isTeam
                        ? `Team Roster & Individual Check-In (${pass.checkedInCount}/${pass.participantCount})`
                        : 'Participant Information'}
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {pass.participants.map((member, idx) => (
                      <div
                        key={`${member.email}-${idx}`}
                        className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900">
                            {member.name}
                            {member.isLeader && (
                              <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                                Team Leader
                              </span>
                            )}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {member.email}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {member.usn || 'No USN'} •{' '}
                            {member.department || 'General'}{' '}
                            {member.academicYear
                              ? `(${member.academicYear})`
                              : ''}
                          </p>
                        </div>
                        {member.checkedIn && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Checked In
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

            <div className="border-t border-dashed border-slate-200 bg-white px-6 py-3 text-center text-[11px] text-slate-400">
              Security Note: This QR code contains only an encrypted cryptographic token verified server-side. No personal contact data is encoded in the QR payload.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
