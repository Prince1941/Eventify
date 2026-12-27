import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Lock,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import AdminSectionNav from '../components/AdminSectionNav';
import Toast from '../components/Toast';
import { getAuditLogsAdmin } from '../services/eventService';

const OUTCOME_BADGE = {
  success: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  partial: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  failure: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  denied: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
};

export default function AdminActivityLogsPage() {
  const [data, setData] = useState({
    logs: [],
    totalCount: 0,
    page: 1,
    totalPages: 1,
    availableActionTypes: [],
  });
  const [actionType, setActionType] = useState('All');
  const [actorRole, setActorRole] = useState('All');
  const [outcome, setOutcome] = useState('All');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [inspectLog, setInspectLog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAuditLogsAdmin({
        actionType,
        actorRole,
        outcome,
        search: search || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        limit: 20,
      });
      if (res) setData(res);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Audit Load Failed',
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [actionType, actorRole, outcome, search, startDate, endDate, page]);

  useEffect(() => {
    const id = setTimeout(loadLogs, 0);
    return () => clearTimeout(id);
  }, [loadLogs]);

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Security &amp; Activity Audit Logs
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Append-only backend audit trail recording authentication, events, bookings, approvals, bulk jobs, and permission changes.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
          <Lock className="h-3.5 w-3.5 text-indigo-600" />
          Read-Only Immutable Trail ({data.totalCount})
        </span>
      </div>

      <AdminSectionNav />

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search actor, action, target ID, or reason..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-8 text-xs"
          />
        </div>

        <select
          value={actionType}
          onChange={(e) => {
            setActionType(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Actions</option>
          {(data.availableActionTypes || []).map((act) => (
            <option key={act} value={act}>
              {act}
            </option>
          ))}
        </select>

        <select
          value={actorRole}
          onChange={(e) => {
            setActorRole(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Roles</option>
          <option value="admin">Admin</option>
          <option value="organizer">Organizer</option>
          <option value="student">Student</option>
          <option value="anonymous">Anonymous</option>
          <option value="system">System</option>
        </select>

        <select
          value={outcome}
          onChange={(e) => {
            setOutcome(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Outcomes</option>
          <option value="success">Success</option>
          <option value="partial">Partial</option>
          <option value="failure">Failure</option>
          <option value="denied">Denied</option>
        </select>

        <div className="flex gap-1.5">
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="w-1/2 rounded-xl border border-slate-300 px-2 py-2 text-[11px]"
            aria-label="Start date"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="w-1/2 rounded-xl border border-slate-300 px-2 py-2 text-[11px]"
            aria-label="End date"
          />
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor &amp; Role</th>
                <th className="px-4 py-3">Action Type</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Outcome</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin text-indigo-600" />
                    Loading audit logs...
                  </td>
                </tr>
              ) : (data.logs || []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No activity logs match the selected filters.
                  </td>
                </tr>
              ) : (
                data.logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {log.actorName || log.actorEmail || 'System'}
                      </p>
                      <p className="text-[11px] text-slate-500 capitalize">
                        {log.actorRole} {log.actorId ? `• ${log.actorId.slice(-6)}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <code className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700">
                        {log.actionType}
                      </code>
                      {log.reason && (
                        <p className="mt-1 max-w-xs truncate text-[11px] text-slate-500">
                          {log.reason}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <span className="capitalize">{log.targetType}</span>
                      {log.targetId && (
                        <p className="font-mono text-[10px] text-slate-400">
                          {log.targetId}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${OUTCOME_BADGE[log.outcome] || OUTCOME_BADGE.success}`}
                      >
                        {log.outcome}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setInspectLog(log)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3 w-3" />
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span>
              Page {data.page} of {data.totalPages} ({data.totalCount} records)
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold disabled:opacity-45"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Inspect Log Modal */}
      {inspectLog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-modal-enter w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Activity className="h-4 w-4 text-indigo-600" />
                Audit Record: {inspectLog.actionType}
              </h2>
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <p className="text-slate-600">
                <strong>Actor:</strong> {inspectLog.actorName || inspectLog.actorEmail || 'System'} ({inspectLog.actorRole}, ID: {inspectLog.actorId || 'N/A'})
              </p>
              <p className="text-slate-600">
                <strong>Target:</strong> {inspectLog.targetType} • {inspectLog.targetId || 'N/A'}
              </p>
              {inspectLog.reason && (
                <p className="text-slate-600">
                  <strong>Reason:</strong> {inspectLog.reason}
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1 font-bold text-slate-700">Before</p>
                  <pre className="max-h-40 overflow-auto rounded-xl bg-slate-900 p-2.5 text-[11px] text-slate-100">
                    {JSON.stringify(inspectLog.changes?.before ?? null, null, 2)}
                  </pre>
                </div>
                <div>
                  <p className="mb-1 font-bold text-slate-700">After</p>
                  <pre className="max-h-40 overflow-auto rounded-xl bg-slate-900 p-2.5 text-[11px] text-emerald-300">
                    {JSON.stringify(inspectLog.changes?.after ?? null, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
