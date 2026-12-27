import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  QrCode,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { verifyEventPass } from '../services/eventService';

export default function PassVerificationModal({
  isOpen,
  events = [],
  onClose,
  onVerified,
}) {
  const [selectedEventId, setSelectedEventId] = useState(
    () => events[0]?.id || ''
  );
  const [qrInput, setQrInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [inspectedData, setInspectedData] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  if (!isOpen) return null;

  const effectiveEventId = selectedEventId || events[0]?.id || '';

  async function handleInspect(e) {
    e.preventDefault();
    if (!qrInput.trim() || !effectiveEventId || loading) return;
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const data = await verifyEventPass({
        qrToken: qrInput.trim(),
        eventId: effectiveEventId,
        inspectOnly: true,
      });
      setInspectedData(data);
    } catch (err) {
      setInspectedData(null);
      setError(err.message || 'Pass verification failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCheckIn(memberEmail = null) {
    if (!qrInput.trim() || !effectiveEventId || loading) return;
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const data = await verifyEventPass({
        qrToken: qrInput.trim(),
        eventId: effectiveEventId,
        ...(memberEmail ? { memberEmail } : { checkInAll: true }),
      });
      setInspectedData(data);
      setSuccessMsg(data.message || 'Check-in completed.');
      if (onVerified) {
        onVerified(data);
      }
    } catch (err) {
      setError(err.message || 'Check-in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-verify-modal-title"
    >
      <div className="animate-modal-enter flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="qr-verify-modal-title"
                className="text-base font-bold text-slate-900"
              >
                Verify QR Event Pass &amp; Check-In
              </h2>
              <p className="text-xs text-slate-500">
                Server-verified token check with cross-event &amp; revocation protection.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <form onSubmit={handleInspect} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Gate / Event Selection
              </label>
              <select
                value={effectiveEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value);
                  setInspectedData(null);
                  setError('');
                  setSuccessMsg('');
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500"
              >
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.title} ({evt.date})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Scanned QR Token String
              </label>
              <input
                type="text"
                required
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Paste scanned token (EVTIFY-PASS:... or raw token)"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={loading || !qrInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Inspect Pass
              </button>
              <button
                type="button"
                disabled={loading || !qrInput.trim()}
                onClick={() => handleCheckIn(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Verify &amp; Check In All
              </button>
            </div>
          </form>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {inspectedData && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <code className="font-mono text-xs font-bold text-indigo-700">
                    {inspectedData.pass?.passCode}
                  </code>
                  <p className="text-sm font-bold text-slate-900">
                    {inspectedData.teamName ||
                      inspectedData.participants?.[0]?.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    Reg ID: {inspectedData.registrationId} •{' '}
                    <span className="capitalize">
                      {inspectedData.registrationType}
                    </span>
                  </p>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-indigo-700 capitalize ring-1 ring-indigo-200">
                  Pass: {inspectedData.pass?.status}
                </span>
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <Users className="h-3.5 w-3.5 text-indigo-600" />
                  Participants ({inspectedData.pass?.checkedInCount || 0}/
                  {inspectedData.pass?.totalParticipants || 1} checked in)
                </p>

                {inspectedData.participants?.map((member) => (
                  <div
                    key={member.email}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {member.name}
                        {member.isLeader && (
                          <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            Leader
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {member.usn ? `${member.usn} • ` : ''}
                        {member.email}
                      </p>
                    </div>
                    {member.checkedIn ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Checked In
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleCheckIn(member.email)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Check In
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
