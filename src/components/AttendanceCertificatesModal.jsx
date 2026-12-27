import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  getEventAttendance,
  getEventCertificates,
  issueEventCertificate,
  markEventAttendance,
} from '../services/eventService';

export default function AttendanceCertificatesModal({
  event,
  onClose,
  onToast,
}) {
  const [roster, setRoster] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');

  const loadData = useCallback(async () => {
    if (!event) return;
    setLoading(true);
    try {
      const [attData, certList] = await Promise.all([
        getEventAttendance(event.id),
        getEventCertificates(event.id),
      ]);
      setRoster(Array.isArray(attData?.roster) ? attData.roster : []);
      setCertificates(Array.isArray(certList) ? certList : []);
    } catch (err) {
      if (onToast) {
        onToast('error', 'Load Failed', err.message || 'Could not load roster.');
      }
    } finally {
      setLoading(false);
    }
  }, [event, onToast]);

  useEffect(() => {
    if (!event) return undefined;
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [event, loadData]);

  if (!event) return null;

  const certByEmail = new Map(
    certificates.map((c) => [String(c.recipientEmail || '').toLowerCase(), c])
  );

  async function handleMark(row, status) {
    const key = `att:${row.registrationId}:${row.participantEmail}`;
    setBusyKey(key);
    try {
      await markEventAttendance(event.id, {
        registrationId: row.registrationId,
        participantEmail: row.participantEmail,
        status,
        reason: `Marked ${status} from Manage Events roster`,
      });
      await loadData();
      if (onToast) {
        onToast(
          'success',
          'Attendance Saved',
          `Marked ${row.participantName} as ${status}.`
        );
      }
    } catch (err) {
      if (onToast) {
        onToast('error', 'Update Failed', err.message);
      }
    } finally {
      setBusyKey('');
    }
  }

  async function handleIssueCertificate(row) {
    const key = `cert:${row.registrationId}:${row.participantEmail}`;
    setBusyKey(key);
    try {
      const cert = await issueEventCertificate(event.id, {
        registrationId: row.registrationId,
        recipientEmail: row.participantEmail,
        title: `Certificate of Participation — ${event.title}`,
      });
      await loadData();
      if (onToast) {
        onToast(
          'success',
          'Certificate Issued',
          `Issued ${cert.certificateCode || 'certificate'} to ${row.participantName}.`
        );
      }
    } catch (err) {
      if (onToast) {
        onToast('error', 'Issue Failed', err.message);
      }
    } finally {
      setBusyKey('');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="animate-modal-enter flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Attendance &amp; Certificates — {event.title}
              </h2>
              <p className="text-xs text-slate-500">
                {roster.length} active participant(s) • {certificates.length}{' '}
                certificate(s) issued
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

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-14 text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
              Loading participant roster...
            </div>
          ) : roster.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
              No active student registrations exist for this event yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Participant</th>
                    <th className="px-4 py-3">Reg ID / Status</th>
                    <th className="px-4 py-3">Attendance</th>
                    <th className="px-4 py-3 text-right">Certificate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {roster.map((row) => {
                    const existingCert = certByEmail.get(
                      String(row.participantEmail || '').toLowerCase()
                    );
                    const attBusy =
                      busyKey ===
                      `att:${row.registrationId}:${row.participantEmail}`;
                    const certBusy =
                      busyKey ===
                      `cert:${row.registrationId}:${row.participantEmail}`;

                    return (
                      <tr
                        key={`${row.registrationId}-${row.participantEmail}`}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">
                            {row.participantName}
                          </p>
                          <p className="text-slate-500">{row.participantEmail}</p>
                          {row.teamName && (
                            <span className="mt-0.5 inline-block rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                              Team: {row.teamName}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <code className="font-mono text-[11px] font-semibold text-slate-700">
                            {row.registrationId}
                          </code>
                          <p className="mt-0.5 capitalize text-slate-500">
                            {row.registrationStatus}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={attBusy}
                              onClick={() => handleMark(row, 'present')}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                row.attendanceStatus === 'present'
                                  ? 'bg-emerald-600 text-white'
                                  : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Present
                            </button>
                            <button
                              type="button"
                              disabled={attBusy}
                              onClick={() => handleMark(row, 'checked-in')}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                row.attendanceStatus === 'checked-in'
                                  ? 'bg-indigo-600 text-white'
                                  : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                              }`}
                            >
                              <UserCheck className="h-3 w-3" />
                              Checked-In
                            </button>
                            <button
                              type="button"
                              disabled={attBusy}
                              onClick={() => handleMark(row, 'absent')}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                row.attendanceStatus === 'absent'
                                  ? 'bg-red-600 text-white'
                                  : 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                              }`}
                            >
                              <XCircle className="h-3 w-3" />
                              Absent
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {existingCert ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${
                                existingCert.status === 'revoked'
                                  ? 'bg-red-50 text-red-700 ring-red-200'
                                  : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                              }`}
                            >
                              <Award className="h-3 w-3" />
                              {existingCert.certificateCode}
                            </span>
                          ) : row.registrationStatus === 'approved' &&
                            (row.attendanceStatus === 'present' ||
                              row.attendanceStatus === 'checked-in') ? (
                            <button
                              type="button"
                              disabled={certBusy}
                              onClick={() => handleIssueCertificate(row)}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                            >
                              <Award className="h-3.5 w-3.5" />
                              {certBusy ? 'Issuing...' : 'Issue Cert'}
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              Mark attendance first
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
