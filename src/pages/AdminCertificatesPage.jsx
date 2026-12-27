import {
  AlertTriangle,
  Award,
  Ban,
  CheckCircle2,
  Eye,
  History,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import CertificatePreviewModal from '../components/CertificatePreviewModal';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import {
  bulkIssueEventCertificates,
  getAllEvents,
  getEventCertificateOverview,
  issueEventCertificate,
  reissueCertificate,
  revokeCertificate,
} from '../services/eventService';

export default function AdminCertificatesPage() {
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');

  const [customTitle, setCustomTitle] = useState('');
  const [signatoryName, setSignatoryName] = useState('Dr. Meera Nair');
  const [institutionName, setInstitutionName] = useState(
    'Eventify Institute of Technology'
  );

  const [exceptionModal, setExceptionModal] = useState(null);
  const [exceptionReason, setExceptionReason] = useState('');
  const [revokeModal, setRevokeModal] = useState(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [previewCert, setPreviewCert] = useState(null);
  const [toast, setToast] = useState(null);

  const loadEvents = useCallback(async () => {
    try {
      const list = await getAllEvents();
      setEvents(list);
      setSelectedEventId((prev) => prev || list[0]?.id || '');
    } catch {
      // Ignore error
    }
  }, []);

  const loadOverview = useCallback(async (evtId) => {
    if (!evtId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getEventCertificateOverview(evtId);
      setOverview(data);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Load Failed',
        message: err.message || 'Unable to load event certificate overview.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadEvents, 0);
    return () => clearTimeout(id);
  }, [loadEvents]);

  useEffect(() => {
    if (!selectedEventId) return undefined;
    const id = setTimeout(() => loadOverview(selectedEventId), 0);
    return () => clearTimeout(id);
  }, [selectedEventId, loadOverview]);

  async function handleBulkGenerate() {
    if (!selectedEventId || busyKey) return;
    setBusyKey('bulk');
    try {
      const res = await bulkIssueEventCertificates(selectedEventId, {
        title: customTitle.trim() || undefined,
        signatoryName: signatoryName.trim() || undefined,
        institutionName: institutionName.trim() || undefined,
      });
      await loadOverview(selectedEventId);
      setToast({
        type: 'success',
        title: 'Bulk Generation Complete',
        message: `Issued ${res.issuedCount} new certificate(s). Skipped ${res.skippedDuplicatesCount} existing & ${res.skippedIneligibleCount} unverified/non-attending.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Bulk Generation Failed',
        message: err.message,
      });
    } finally {
      setBusyKey('');
    }
  }

  async function handleGenerateSingle(row) {
    const key = `gen:${row.participantEmail}`;
    if (busyKey) return;
    setBusyKey(key);
    try {
      const cert = await issueEventCertificate(selectedEventId, {
        registrationId: row.registrationId,
        recipientEmail: row.participantEmail,
        title: customTitle.trim() || undefined,
        signatoryName: signatoryName.trim() || undefined,
        institutionName: institutionName.trim() || undefined,
      });
      await loadOverview(selectedEventId);
      setToast({
        type: 'success',
        title: 'Certificate Issued',
        message: `Issued ${cert.certificateCode} to ${row.participantName}.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Issuance Blocked',
        message: err.message,
      });
    } finally {
      setBusyKey('');
    }
  }

  async function handleConfirmException(e) {
    e.preventDefault();
    if (!exceptionModal || busyKey) return;
    setBusyKey('exception');
    try {
      const cert = await issueEventCertificate(selectedEventId, {
        registrationId: exceptionModal.registrationId,
        recipientEmail: exceptionModal.participantEmail,
        title: customTitle.trim() || undefined,
        signatoryName: signatoryName.trim() || undefined,
        institutionName: institutionName.trim() || undefined,
        manualException: true,
        exceptionReason: exceptionReason.trim(),
      });
      setExceptionModal(null);
      setExceptionReason('');
      await loadOverview(selectedEventId);
      setToast({
        type: 'success',
        title: 'Exception Authorized & Issued',
        message: `Issued ${cert.certificateCode} to ${exceptionModal.participantName} with logged exception.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Exception Failed',
        message: err.message,
      });
    } finally {
      setBusyKey('');
    }
  }

  async function handleConfirmRevoke(e) {
    e.preventDefault();
    if (!revokeModal || busyKey) return;
    setBusyKey('revoke');
    try {
      const cert = await revokeCertificate(
        revokeModal.id || revokeModal._id,
        revokeReason.trim()
      );
      setRevokeModal(null);
      setRevokeReason('');
      await loadOverview(selectedEventId);
      setToast({
        type: 'info',
        title: 'Certificate Revoked',
        message: `${cert.certificateCode} is now revoked.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Revoke Failed',
        message: err.message,
      });
    } finally {
      setBusyKey('');
    }
  }

  async function handleReissue(cert) {
    const key = `reissue:${cert.certificateCode}`;
    if (busyKey) return;
    setBusyKey(key);
    try {
      const updated = await reissueCertificate(cert.id || cert._id, {
        title: customTitle.trim() || undefined,
      });
      await loadOverview(selectedEventId);
      setToast({
        type: 'success',
        title: 'Certificate Reissued',
        message: `Rotated to new Certificate ID ${updated.certificateCode}.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Reissue Failed',
        message: err.message,
      });
    } finally {
      setBusyKey('');
    }
  }

  const summary = overview?.summary || {
    totalApproved: 0,
    eligibleAttended: 0,
    issuedActive: 0,
    revokedCount: 0,
  };
  const participants = overview?.participants || [];
  const history = overview?.history || [];

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <Award className="h-3.5 w-3.5" />
            Certificate Authority
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Certificate Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Verify attendance eligibility, bulk-generate A4 PDF certificates, authorize exceptions, or revoke/reissue credentials.
          </p>
        </div>

        <button
          type="button"
          disabled={!selectedEventId || busyKey === 'bulk'}
          onClick={handleBulkGenerate}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50"
        >
          {busyKey === 'bulk' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Bulk Generate Eligible
        </button>
      </div>

      {/* Event Selector & Template Customization */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs md:grid-cols-4">
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Select Event
          </label>
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500"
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
            Certificate Title (Optional)
          </label>
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Certificate of Participation"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Authorized Signatory
          </label>
          <input
            type="text"
            value={signatoryName}
            onChange={(e) => setSignatoryName(e.target.value)}
            placeholder="Dr. Meera Nair"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
          />
        </div>
        <div className="md:col-span-4">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Institution Name
          </label>
          <input
            type="text"
            value={institutionName}
            onChange={(e) => setInstitutionName(e.target.value)}
            className="w-full max-w-md rounded-xl border border-slate-300 px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Approved Participants"
          value={summary.totalApproved}
          subtitle="Total registered in event"
          icon={Users}
          variant="indigo"
        />
        <StatsCard
          title="Attended & Eligible"
          value={summary.eligibleAttended}
          subtitle="Verified present / checked-in"
          icon={CheckCircle2}
          variant="emerald"
        />
        <StatsCard
          title="Active Certificates"
          value={summary.issuedActive}
          subtitle="Valid issued credentials"
          icon={ShieldCheck}
          variant="indigo"
        />
        <StatsCard
          title="Revoked Certificates"
          value={summary.revokedCount}
          subtitle="Invalidated credentials"
          icon={Ban}
          variant="amber"
        />
      </div>

      {/* Participants Eligibility & Issuance Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Participant Eligibility &amp; Certificate Controls
          </h2>
          <p className="text-xs text-slate-500">
            Team members are evaluated individually based on their own attendance record.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center p-12 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
            Loading participant eligibility...
          </div>
        ) : participants.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No approved registrations found for this event.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3.5">Participant</th>
                  <th className="px-4 py-3.5">Reg ID / Team</th>
                  <th className="px-4 py-3.5">Attendance</th>
                  <th className="px-4 py-3.5">Certificate</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {participants.map((row) => {
                  const cert = row.certificate;
                  return (
                    <tr
                      key={`${row.registrationId}-${row.participantEmail}`}
                      className="hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {row.participantName}
                          {row.isLeader && (
                            <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                              Leader
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {row.usn ? `${row.usn} • ` : ''}
                          {row.participantEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <code className="font-mono text-[11px] font-semibold text-slate-700">
                          {row.registrationId}
                        </code>
                        {row.teamName && (
                          <p className="mt-0.5 text-[11px] font-medium text-violet-700">
                            Team: {row.teamName}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.attended ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 capitalize ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-3 w-3" />
                            {row.attendanceStatus} (Eligible)
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 capitalize ring-1 ring-amber-200">
                            {row.attendanceStatus} (Not Eligible)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {cert ? (
                          <div>
                            <code className="font-mono text-[11px] font-bold text-indigo-700">
                              {cert.certificateCode}
                            </code>
                            <p className="mt-0.5 text-[11px] capitalize">
                              <span
                                className={
                                  cert.status === 'revoked'
                                    ? 'font-semibold text-red-600'
                                    : 'font-semibold text-emerald-600'
                                }
                              >
                                {cert.status}
                              </span>
                              {cert.manualException ? ' • Exception' : ''}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">Not issued</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {!cert && row.attended && (
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => handleGenerateSingle(row)}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                            >
                              <Award className="h-3.5 w-3.5" />
                              Generate
                            </button>
                          )}

                          {!cert && !row.attended && (
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => {
                                setExceptionModal(row);
                                setExceptionReason('');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Manual Exception
                            </button>
                          )}

                          {cert && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewCert({
                                    ...cert,
                                    event: overview?.event,
                                  })
                                }
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                                title="Preview Certificate"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(busyKey)}
                                onClick={() => handleReissue(cert)}
                                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                                title="Reissue New ID"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                Reissue
                              </button>
                              {cert.status === 'active' && (
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() => {
                                    setRevokeModal(cert);
                                    setRevokeReason('');
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                                >
                                  <Ban className="h-3.5 w-3.5" />
                                  Revoke
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Generation & Audit History */}
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">
            Certificate Generation &amp; Audit History
          </h2>
        </div>

        {history.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No certificate history recorded for this event yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.slice(0, 20).map((entry, idx) => (
              <div
                key={`${entry.certificateCode}-${entry.action}-${idx}`}
                className="flex flex-col justify-between gap-2 py-2.5 text-xs sm:flex-row sm:items-center"
              >
                <div>
                  <span className="mr-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                    {entry.action.replace('_', ' ')}
                  </span>
                  <strong className="text-slate-900">
                    {entry.recipientName}
                  </strong>{' '}
                  (<code className="font-mono">{entry.certificateCode}</code>)
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    By {entry.actorName || 'Admin'} • {entry.reason}
                  </p>
                </div>
                <span className="shrink-0 text-[11px] text-slate-400">
                  {entry.timestamp
                    ? new Date(entry.timestamp).toLocaleString()
                    : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Manual Exception Authorization Modal */}
      {exceptionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmException}
            className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <button
                type="button"
                onClick={() => setExceptionModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Authorize Manual Exception
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              <strong>{exceptionModal.participantName}</strong> does not have a valid attendance scan. Provide a logged justification to issue a certificate exception.
            </p>
            <textarea
              rows={3}
              required
              minLength={5}
              value={exceptionReason}
              onChange={(e) => setExceptionReason(e.target.value)}
              placeholder="e.g., Participated virtually as remote presenter approved by faculty coordinator"
              className="mt-3 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setExceptionModal(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey === 'exception'}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                Authorize &amp; Issue
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Revoke Certificate Modal */}
      {revokeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmRevoke}
            className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 text-red-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <button
                type="button"
                onClick={() => setRevokeModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="text-base font-bold text-slate-900">
              Revoke Certificate {revokeModal.certificateCode}?
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Provide a mandatory reason. Public verification will immediately display this certificate as revoked.
            </p>
            <textarea
              rows={3}
              required
              minLength={3}
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="e.g., Duplicate issuance or attendance discrepancy"
              className="mt-3 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-red-500"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeModal(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyKey === 'revoke'}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                Confirm Revoke
              </button>
            </div>
          </form>
        </div>
      )}

      <CertificatePreviewModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
