import {
  CheckCircle2,
  Download,
  Layers,
  Loader2,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import AdminSectionNav from '../components/AdminSectionNav';
import Toast from '../components/Toast';
import {
  executeBulkOperationAdmin,
  exportSelectedParticipantsCsvBlob,
  getAdminVolunteerApplications,
  getAllRegistrationsAdmin,
  getAnnouncements,
  getBulkJobByIdAdmin,
  getBulkJobsAdmin,
  retryBulkJobAdmin,
} from '../services/eventService';

const OP_LABELS = {
  approve_registrations: 'Approve Registrations',
  reject_registrations: 'Reject Registrations',
  cancel_registrations: 'Cancel Registrations',
  notify_participants: 'Send Notification to Participants',
  generate_certificates: 'Generate Certificates for Verified Attendees',
  assign_volunteer_shifts: 'Assign Volunteer Shift',
  publish_announcements: 'Publish Draft / Scheduled Announcements',
};

export default function AdminBulkOperationsPage() {
  const [domain, setDomain] = useState('registrations');
  const [registrations, setRegistrations] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [activeJob, setActiveJob] = useState(null);

  const [selectedIds, setSelectedIds] = useState([]);
  const [operationType, setOperationType] = useState('approve_registrations');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [shiftName, setShiftName] = useState('Morning Shift');
  const [shiftDate, setShiftDate] = useState('');
  const [shiftTime, setShiftTime] = useState('09:00 AM - 01:00 PM');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [regs, volsRes, annsRes, jobList] = await Promise.all([
        getAllRegistrationsAdmin().catch(() => []),
        getAdminVolunteerApplications({ limit: 50 }).catch(() => ({
          applications: [],
        })),
        getAnnouncements({ status: 'All', limit: 50 }).catch(() => ({
          announcements: [],
        })),
        getBulkJobsAdmin(15).catch(() => []),
      ]);
      setRegistrations(Array.isArray(regs) ? regs : []);
      setVolunteers(volsRes?.applications || []);
      setAnnouncements(annsRes?.announcements || []);
      setJobs(Array.isArray(jobList) ? jobList : []);
    } catch (err) {
      setToast({ type: 'error', title: 'Load Failed', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  // Poll queued background job until completed
  useEffect(() => {
    if (!activeJob || !['queued', 'processing'].includes(activeJob.status)) {
      return undefined;
    }
    const timer = setInterval(async () => {
      try {
        const fresh = await getBulkJobByIdAdmin(activeJob.id);
        setActiveJob(fresh);
        if (!['queued', 'processing'].includes(fresh.status)) {
          await loadData();
        }
      } catch {
        clearInterval(timer);
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [activeJob, loadData]);

  function switchDomain(nextDomain) {
    setDomain(nextDomain);
    setSelectedIds([]);
    if (nextDomain === 'registrations') {
      setOperationType('approve_registrations');
    } else if (nextDomain === 'volunteers') {
      setOperationType('assign_volunteer_shifts');
    } else {
      setOperationType('publish_announcements');
    }
  }

  function toggleSelect(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const visibleRows =
    domain === 'registrations'
      ? registrations
      : domain === 'volunteers'
        ? volunteers
        : announcements;

  function toggleSelectAll() {
    if (selectedIds.length === visibleRows.length && visibleRows.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleRows.map((r) => r.id));
    }
  }

  async function handleConfirmExecute() {
    if (submitting || selectedIds.length === 0) return;
    setSubmitting(true);
    try {
      const res = await executeBulkOperationAdmin({
        confirmBulk: true,
        operationType,
        ids: selectedIds,
        idempotencyKey: `${operationType}-${selectedIds.slice(0, 4).join('-')}-${Date.now()}`,
        title: notifTitle,
        message: notifMessage,
        shiftName,
        shiftDate,
        shiftTime,
      });
      setConfirmOpen(false);
      setActiveJob(res.job);
      await loadData();
      setToast({
        type:
          res.job.failureCount === 0
            ? 'success'
            : res.job.successCount > 0
              ? 'info'
              : 'error',
        title: res.asyncQueued ? 'Background Job Queued' : 'Bulk Operation Complete',
        message: `Job ${res.job.jobCode}: ${res.job.successCount} ok, ${res.job.skippedCount} skipped, ${res.job.failureCount} failed.`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Bulk Failed', message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetry(jobId) {
    try {
      const retried = await retryBulkJobAdmin(jobId);
      setActiveJob(retried);
      await loadData();
      setToast({
        type: 'info',
        title: 'Retry Finished',
        message: `Retry job ${retried.jobCode}: ${retried.successCount} ok, ${retried.failureCount} failed.`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Retry Blocked', message: err.message });
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Admin Bulk Operations Center
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Execute validated batch approvals, cancellations, notifications, certificates, volunteer shifts, announcements, and CSV exports with full per-record audit logging.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200">
          <Layers className="h-3.5 w-3.5" />
          Selected: {selectedIds.length} record(s)
        </span>
      </div>

      <AdminSectionNav />

      {/* Target Domain & Action Bar */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              ['registrations', `Registrations (${registrations.length})`],
              ['volunteers', `Volunteers (${volunteers.length})`],
              ['announcements', `Announcements (${announcements.length})`],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => switchDomain(key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                  domain === key
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={operationType}
              onChange={(e) => setOperationType(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
            >
              {domain === 'registrations' && (
                <>
                  <option value="approve_registrations">Approve Registrations</option>
                  <option value="reject_registrations">Reject Registrations</option>
                  <option value="cancel_registrations">Cancel Registrations</option>
                  <option value="notify_participants">Send Notification</option>
                  <option value="generate_certificates">Generate Certificates</option>
                </>
              )}
              {domain === 'volunteers' && (
                <option value="assign_volunteer_shifts">Assign Volunteer Shifts</option>
              )}
              {domain === 'announcements' && (
                <option value="publish_announcements">Publish Announcements</option>
              )}
            </select>

            {domain === 'registrations' && (
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => exportSelectedParticipantsCsvBlob(selectedIds)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                Export Selected CSV
              </button>
            )}

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45"
            >
              Run Bulk Action ({selectedIds.length})
            </button>
          </div>
        </div>

        {/* Context inputs for Notify or Shift Assign */}
        {operationType === 'notify_participants' && (
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
            <input
              placeholder="Notification Title *"
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              placeholder="Notification Message *"
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        )}

        {operationType === 'assign_volunteer_shifts' && (
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
            <input
              placeholder="Shift Name *"
              value={shiftName}
              onChange={(e) => setShiftName(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={shiftDate}
              onChange={(e) => setShiftDate(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              placeholder="Time Window (e.g. 09:00 AM - 01:00 PM)"
              value={shiftTime}
              onChange={(e) => setShiftTime(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        )}
      </div>

      {/* Multi-select Record Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={
                      visibleRows.length > 0 &&
                      selectedIds.length === visibleRows.length
                    }
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="px-4 py-3">Record</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin text-indigo-600" />
                    Loading records...
                  </td>
                </tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                    No records available in this category.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      selectedIds.includes(row.id)
                        ? 'bg-indigo-50/50'
                        : 'hover:bg-slate-50/70'
                    }
                  >
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleSelect(row.id)}
                      />
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {domain === 'registrations'
                        ? row.teamName || row.participant?.name || row.studentName
                        : domain === 'volunteers'
                          ? row.applicantName
                          : row.title}
                      <p className="text-[11px] font-normal text-slate-500">
                        {row.registrationCode || row.applicationCode || row.targetAudience}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {domain === 'registrations'
                        ? `${row.event?.title || 'Event'} • ${row.participantCount || 1} participant(s)`
                        : domain === 'volunteers'
                          ? `${row.opportunity?.roleName || 'Volunteer'} — ${row.event?.title || ''}`
                          : row.content?.slice(0, 80)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Job Results & History */}
      {activeJob && (
        <div className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Job Result: {activeJob.jobCode} ({activeJob.operationType})
              </h2>
              <p className="text-xs text-slate-600">
                Status: <strong>{activeJob.status}</strong> • Success:{' '}
                {activeJob.successCount} • Skipped: {activeJob.skippedCount} •
                Failed: {activeJob.failureCount}
              </p>
            </div>
            {activeJob.failureCount > 0 && (
              <button
                type="button"
                onClick={() => handleRetry(activeJob.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry {activeJob.failureCount} Failed
              </button>
            )}
          </div>

          <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 text-xs">
            {(activeJob.results || []).map((item, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 px-3 py-2">
                <div>
                  <span className="font-semibold text-slate-900">
                    {item.label || item.id}
                  </span>
                  <p className="text-[11px] text-slate-500">{item.message}</p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    item.status === 'success'
                      ? 'bg-emerald-50 text-emerald-700'
                      : item.status === 'skipped'
                        ? 'bg-slate-100 text-slate-600'
                        : 'bg-red-50 text-red-700'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {jobs.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            Recent Bulk Jobs ({jobs.length})
          </h2>
          <div className="divide-y divide-slate-100 text-xs">
            {jobs.slice(0, 6).map((j) => (
              <div key={j.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono font-bold text-indigo-700">
                    {j.jobCode}
                  </span>{' '}
                  — {OP_LABELS[j.operationType] || j.operationType} (
                  {j.totalRecords} total)
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-600">
                    {j.successCount} ok / {j.failureCount} failed
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveJob(j)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <ShieldAlert className="h-5 w-5 text-amber-500" />
                Confirm Bulk Action
              </h2>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              You are about to execute{' '}
              <strong>{OP_LABELS[operationType] || operationType}</strong> across{' '}
              <strong>{selectedIds.length} selected record(s)</strong>. All capacity, deadline, attendance, and certificate eligibility rules will be validated on the backend per record.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmExecute}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {submitting ? 'Executing...' : 'Confirm & Execute'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
