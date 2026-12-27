import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardEdit,
  Download,
  FilterX,
  Loader2,
  Percent,
  QrCode,
  ScanLine,
  Search,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import {
  ACADEMIC_YEAR_OPTIONS,
  DEPARTMENT_OPTIONS,
} from '../data/initialData';
import {
  getAttendanceDashboard,
  markEventAttendance,
} from '../services/eventService';

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function AdminAttendancePage() {
  const [events, setEvents] = useState([]);
  const [summary, setSummary] = useState({
    totalRegisteredParticipants: 0,
    presentParticipants: 0,
    absentParticipants: 0,
    attendancePercentage: 0,
  });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [eventFilter, setEventFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [manualTarget, setManualTarget] = useState(null);
  const [manualStatus, setManualStatus] = useState('present');
  const [manualReason, setManualReason] = useState('');
  const [submittingManual, setSubmittingManual] = useState(false);
  const [toast, setToast] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  const PAGE_SIZE = 15;
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = rows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const loadDashboard = useCallback(async () => {
    try {
      setLoadError('');
      const data = await getAttendanceDashboard({
        eventId: eventFilter,
        department: departmentFilter,
        academicYear: yearFilter,
        status: statusFilter,
        search: searchQuery,
      });
      setEvents(Array.isArray(data?.events) ? data.events : []);
      setSummary(
        data?.summary || {
          totalRegisteredParticipants: 0,
          presentParticipants: 0,
          absentParticipants: 0,
          attendancePercentage: 0,
        }
      );
      setRows(Array.isArray(data?.rows) ? data.rows : []);
    } catch (err) {
      setLoadError(err.message || 'Unable to load attendance dashboard.');
    } finally {
      setLoading(false);
    }
  }, [eventFilter, departmentFilter, yearFilter, statusFilter, searchQuery]);

  useEffect(() => {
    const id = setTimeout(loadDashboard, 0);
    return () => clearTimeout(id);
  }, [loadDashboard]);

  const hasFilters =
    eventFilter !== 'All' ||
    departmentFilter !== 'All' ||
    yearFilter !== 'All' ||
    statusFilter !== 'All' ||
    Boolean(searchQuery.trim());

  function clearFilters() {
    setEventFilter('All');
    setDepartmentFilter('All');
    setYearFilter('All');
    setStatusFilter('All');
    setSearchQuery('');
  }

  function handleExportCsv() {
    const headers = [
      'Event Name',
      'Event Date',
      'Registration ID',
      'Type',
      'Team Name',
      'Participant Name',
      'USN',
      'Email',
      'Department',
      'Academic Year',
      'Attendance Status',
      'Method',
      'Checked-In At',
      'Marked By',
      'Audit Reason',
    ];

    const csvRows = rows.map((r) => [
      r.eventTitle,
      r.eventDate,
      r.registrationId,
      r.registrationType,
      r.teamName || 'N/A',
      r.participantName,
      r.usn || 'N/A',
      r.participantEmail,
      r.department || 'N/A',
      r.academicYear || 'N/A',
      r.isPresent ? r.attendanceStatus : 'absent',
      r.method || 'none',
      r.checkedInAt ? new Date(r.checkedInAt).toISOString() : '',
      r.markedByName ? `${r.markedByName} (${r.markedByRole || 'admin'})` : '',
      r.reason || '',
    ]);

    const csvContent = [headers, ...csvRows]
      .map((line) => line.map(escapeCsvCell).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `eventify-attendance-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setToast({
      type: 'success',
      title: 'Attendance CSV Exported',
      message: `Exported ${rows.length} participant attendance record(s).`,
    });
  }

  async function handleManualSubmit(e) {
    e.preventDefault();
    if (!manualTarget || submittingManual) return;

    if (manualReason.trim().length < 3) {
      setToast({
        type: 'error',
        title: 'Audit Reason Required',
        message: 'Please enter a short audit reason (at least 3 characters).',
      });
      return;
    }

    setSubmittingManual(true);
    try {
      await markEventAttendance(manualTarget.eventId, {
        registrationId: manualTarget.registrationId,
        participantEmail: manualTarget.participantEmail,
        status: manualStatus,
        reason: manualReason.trim(),
      });
      setManualTarget(null);
      setManualReason('');
      await loadDashboard();
      setToast({
        type: 'success',
        title: 'Manual Attendance Recorded',
        message: `Updated ${manualTarget.participantName} to "${manualStatus}" with audit log.`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Update Failed',
        message: err.message || 'Could not update attendance.',
      });
    } finally {
      setSubmittingManual(false);
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attendance Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor event check-ins, inspect audit trails, mark manual overrides, and export attendance CSVs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/scanner"
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <ScanLine className="h-3.5 w-3.5" />
            Open QR Scanner
          </Link>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* 4 Attendance Metrics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Registered Participants"
          value={summary.totalRegisteredParticipants}
          subtitle="Approved participants in scope"
          icon={Users}
          variant="indigo"
        />
        <StatsCard
          title="Present Participants"
          value={summary.presentParticipants}
          subtitle="QR checked-in or present"
          icon={UserCheck}
          variant="emerald"
        />
        <StatsCard
          title="Absent / Not Checked In"
          value={summary.absentParticipants}
          subtitle="Pending entry or absent"
          icon={UserX}
          variant="amber"
        />
        <StatsCard
          title="Attendance Rate"
          value={`${summary.attendancePercentage}%`}
          subtitle="Overall check-in percentage"
          icon={Percent}
          variant="indigo"
        />
      </div>

      {/* Search & Filter Controls */}
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student name, USN, email, registration ID, or team name..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pr-3 pl-9 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FilterX className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="All">All Permitted Events</option>
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.title}
              </option>
            ))}
          </select>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="All">All Departments</option>
            {DEPARTMENT_OPTIONS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="All">All Academic Years</option>
            {ACADEMIC_YEAR_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="All">All Attendance Statuses</option>
            <option value="present">Present (QR Checked-In / Manual)</option>
            <option value="absent">Absent (Not Checked In)</option>
            <option value="checked-in">QR Checked-In Only</option>
            <option value="explicit_absent">Explicitly Marked Absent</option>
            <option value="unmarked">Unmarked</option>
          </select>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {/* Attendance Table */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading attendance records...
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No approved participant records match the selected filters.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3.5">Participant</th>
                  <th className="px-4 py-3.5">Reg ID &amp; Event</th>
                  <th className="px-4 py-3.5">Dept / Year</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Method &amp; Audit</th>
                  <th className="px-4 py-3.5 text-right">Manual Mark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRows.map((row) => (
                  <tr
                    key={`${row.eventId}-${row.registrationId}-${row.participantEmail}`}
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
                      <p className="mt-0.5 max-w-[200px] truncate font-medium text-slate-700">
                        {row.eventTitle}
                      </p>
                      {row.teamName && (
                        <span className="mt-0.5 inline-block rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                          Team: {row.teamName}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="max-w-[160px] truncate text-slate-700">
                        {row.department || '—'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {row.academicYear || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {row.isPresent ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 capitalize ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          {row.attendanceStatus}
                        </span>
                      ) : row.attendanceStatus === 'absent' ? (
                        <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
                          Absent
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                          Unmarked
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.method ? (
                        <div>
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            {row.method === 'qr_scan' && (
                              <QrCode className="h-3 w-3 text-indigo-600" />
                            )}
                            {row.method === 'qr_scan' ? 'QR Scan' : 'Manual'}
                          </span>
                          <p className="text-[11px] text-slate-500">
                            {row.markedByName
                              ? `By ${row.markedByName} (${row.markedByRole})`
                              : ''}
                          </p>
                          {row.reason && (
                            <p className="max-w-[200px] truncate text-[10px] text-slate-400">
                              {row.reason}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setManualTarget(row);
                          setManualStatus(
                            row.isPresent ? 'present' : 'present'
                          );
                          setManualReason('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        <ClipboardEdit className="h-3.5 w-3.5" />
                        Mark
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
              <span>
                Showing{' '}
                <strong className="text-slate-900">
                  {(safePage - 1) * PAGE_SIZE + 1}
                </strong>
                –
                <strong className="text-slate-900">
                  {Math.min(safePage * PAGE_SIZE, rows.length)}
                </strong>{' '}
                of <strong className="text-slate-900">{rows.length}</strong>{' '}
                participants
              </span>
              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage(safePage - 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="px-2 font-semibold text-slate-700">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage(safePage + 1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Manual Attendance Audit Modal */}
      {manualTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleManualSubmit}
            className="animate-modal-enter w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Manual Attendance Audit
                </h2>
                <p className="text-xs text-slate-500">
                  {manualTarget.participantName} ({manualTarget.registrationId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Attendance Status
                </label>
                <select
                  value={manualStatus}
                  onChange={(e) => setManualStatus(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="present">Present</option>
                  <option value="checked-in">Checked-In</option>
                  <option value="absent">Absent</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Audit Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  placeholder="e.g., Student phone battery dead — verified via College ID card"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setManualTarget(null)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingManual}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submittingManual && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Save Audit Entry
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
