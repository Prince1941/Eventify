import {
  AlertTriangle,
  ArrowUpDown,
  Ban,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  Eye,
  FilterX,
  Loader2,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import PassVerificationModal from '../components/PassVerificationModal';
import RegistrationDetailsModal from '../components/RegistrationDetailsModal';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import {
  ACADEMIC_YEAR_OPTIONS,
  DEPARTMENT_OPTIONS,
} from '../data/initialData';
import {
  getAdminTeamsOverview,
  getAdminWaitlist,
  getAllEvents,
  getAllParticipantsFromRegistration,
  getAllRegistrationsAdmin,
  isActiveRegistrationStatus,
  processEventWaitlistAdmin,
  reissueRegistrationPass,
  revokeRegistrationPass,
  updateRegistrationStatusAdmin,
} from '../services/eventService';

const STATUS_BADGES = {
  pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

const PASS_BADGES = {
  active: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  used: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  revoked: 'bg-red-50 text-red-700 ring-1 ring-red-200',
};

function formatDateTime(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function ManageRegistrations() {
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [teamsOverview, setTeamsOverview] = useState(null);
  const [waitlistData, setWaitlistData] = useState({ entries: [], totalCount: 0 });
  const [activeView, setActiveView] = useState('registrations');
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [loadError, setLoadError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [eventFilter, setEventFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('latest');

  const [detailsTarget, setDetailsTarget] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const refreshData = useCallback(async () => {
    try {
      setLoadError('');
      const [eventsList, regsList, teamsData, waitRes] = await Promise.all([
        getAllEvents(),
        getAllRegistrationsAdmin(),
        getAdminTeamsOverview().catch(() => null),
        getAdminWaitlist({ limit: 100 }).catch(() => ({ entries: [], totalCount: 0 })),
      ]);
      setEvents(eventsList);
      setRegistrations(regsList);
      setTeamsOverview(teamsData);
      setWaitlistData(waitRes || { entries: [], totalCount: 0 });
    } catch (err) {
      setLoadError(err.message || 'Unable to load registrations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(refreshData, 0);
    return () => clearTimeout(id);
  }, [refreshData]);

  const eventsById = useMemo(
    () => new Map(events.map((evt) => [evt.id, evt])),
    [events]
  );

  const enrichedRegistrations = useMemo(
    () =>
      registrations.map((reg) => {
        const event = reg.event || eventsById.get(reg.eventId);
        const participants = getAllParticipantsFromRegistration(reg);
        const primary =
          reg.registrationType === 'team' ? reg.teamLeader : reg.participant;
        return {
          ...reg,
          eventTitle: event?.title || 'Deleted / Unknown Event',
          eventCategory: event?.category || 'General',
          eventDate: event?.date || '—',
          leaderName: primary?.name || reg.studentName || '—',
          leaderEmail: primary?.email || reg.studentEmail || '—',
          participants,
        };
      }),
    [registrations, eventsById]
  );

  const filteredRegistrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return enrichedRegistrations
      .filter((item) => {
        if (eventFilter !== 'All' && item.eventId !== eventFilter) return false;
        if (typeFilter !== 'All' && item.registrationType !== typeFilter)
          return false;
        if (statusFilter !== 'All' && item.status !== statusFilter)
          return false;

        if (departmentFilter !== 'All') {
          const hasDept = item.participants.some((p) => {
            if (departmentFilter === 'Other') {
              return (
                p.department === 'Other' ||
                (p.department && !DEPARTMENT_OPTIONS.includes(p.department))
              );
            }
            return p.department === departmentFilter;
          });
          if (!hasDept) return false;
        }

        if (yearFilter !== 'All') {
          const hasYear = item.participants.some(
            (p) => p.academicYear === yearFilter
          );
          if (!hasYear) return false;
        }

        if (dateFilter) {
          const regDay = String(item.registeredAt || '').slice(0, 10);
          if (regDay !== dateFilter) return false;
        }

        if (!q) return true;

        const matchesTop =
          item.id.toLowerCase().includes(q) ||
          item.eventTitle.toLowerCase().includes(q) ||
          item.teamName.toLowerCase().includes(q) ||
          item.leaderName.toLowerCase().includes(q) ||
          item.leaderEmail.toLowerCase().includes(q);

        if (matchesTop) return true;

        return item.participants.some(
          (p) =>
            String(p.name || '').toLowerCase().includes(q) ||
            String(p.email || '').toLowerCase().includes(q) ||
            String(p.usn || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'oldest') {
          return String(a.registeredAt || '').localeCompare(
            String(b.registeredAt || '')
          );
        }
        if (sortBy === 'teamSize') {
          return (b.participantCount || 1) - (a.participantCount || 1);
        }
        if (sortBy === 'eventName') {
          return a.eventTitle.localeCompare(b.eventTitle);
        }
        return String(b.registeredAt || '').localeCompare(
          String(a.registeredAt || '')
        );
      });
  }, [
    enrichedRegistrations,
    searchQuery,
    eventFilter,
    typeFilter,
    departmentFilter,
    yearFilter,
    dateFilter,
    statusFilter,
    sortBy,
  ]);

  const PAGE_SIZE = 12;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredRegistrations.length / PAGE_SIZE)
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRegistrations = filteredRegistrations.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const activeRegs = enrichedRegistrations.filter((r) =>
    isActiveRegistrationStatus(r.status)
  );
  const totalActiveParticipants = activeRegs.reduce(
    (sum, r) => sum + (Number(r.participantCount) || 1),
    0
  );
  const pendingCount = enrichedRegistrations.filter(
    (r) => r.status === 'pending'
  ).length;

  const hasFilters =
    Boolean(searchQuery.trim()) ||
    eventFilter !== 'All' ||
    typeFilter !== 'All' ||
    departmentFilter !== 'All' ||
    yearFilter !== 'All' ||
    Boolean(dateFilter) ||
    statusFilter !== 'All';

  async function applyStatusUpdate(registration, nextStatus) {
    const result = await updateRegistrationStatusAdmin(
      registration.id,
      nextStatus
    );
    if (result.success) {
      await refreshData();
      if (detailsTarget?.id === registration.id) {
        setDetailsTarget((prev) =>
          prev
            ? {
                ...prev,
                status: nextStatus,
                passSummary:
                  result.registration?.passSummary ?? prev.passSummary,
              }
            : null
        );
      }
      setToast({
        type: nextStatus === 'approved' ? 'success' : 'info',
        title: `Registration ${nextStatus}`,
        message: `${registration.id} updated to "${nextStatus}".`,
      });
    } else {
      setToast({
        type: 'error',
        title: 'Status Update Failed',
        message: result.message,
      });
    }
  }

  async function applyRevokePass(registration) {
    const result = await revokeRegistrationPass(
      registration.id,
      'Revoked by administrator'
    );
    if (result.success) {
      await refreshData();
      if (detailsTarget?.id === registration.id) {
        setDetailsTarget((prev) =>
          prev ? { ...prev, passSummary: result.pass } : null
        );
      }
      setToast({
        type: 'info',
        title: 'Event Pass Revoked',
        message: result.message,
      });
    } else {
      setToast({
        type: 'error',
        title: 'Revoke Failed',
        message: result.message,
      });
    }
  }

  async function handleReissuePass(registration) {
    const result = await reissueRegistrationPass(registration.id);
    if (result.success) {
      await refreshData();
      if (detailsTarget?.id === registration.id) {
        setDetailsTarget((prev) =>
          prev ? { ...prev, passSummary: result.pass } : null
        );
      }
      setToast({
        type: 'success',
        title: 'Event Pass Reissued',
        message: result.message,
      });
    } else {
      setToast({
        type: 'error',
        title: 'Reissue Failed',
        message: result.message,
      });
    }
  }

  function handleRevokePassClick(registration) {
    setConfirmAction({ registration, nextStatus: 'revoke_pass' });
  }

  function handleStatusAction(registration, nextStatus) {
    if (nextStatus === 'rejected' || nextStatus === 'cancelled') {
      setConfirmAction({ registration, nextStatus });
      return;
    }
    applyStatusUpdate(registration, nextStatus);
  }

  function handleExportCsv() {
    const headers = [
      'Registration ID',
      'Event Name',
      'Event Category',
      'Event Date',
      'Registration Type',
      'Team Name',
      'Team Description',
      'Status',
      'Participant Count',
      'Leader / Student Name',
      'Leader / Student Email',
      'Phone',
      'USN',
      'Department',
      'Academic Year',
      'College',
      'Team Members',
      'Registered At',
    ];

    const rows = filteredRegistrations.map((reg) => {
      const primary =
        reg.registrationType === 'team' ? reg.teamLeader : reg.participant;
      const membersSummary = (reg.members || [])
        .map(
          (m) =>
            `${m.name} (${m.usn || 'N/A'} | ${m.email} | ${m.phone || 'N/A'} | ${m.department || 'N/A'} | ${m.academicYear || 'N/A'})`
        )
        .join('; ');

      return [
        reg.id,
        reg.eventTitle,
        reg.eventCategory,
        reg.eventDate,
        reg.registrationType,
        reg.teamName || '',
        reg.teamDescription || '',
        reg.status,
        reg.participantCount,
        primary?.name || reg.leaderName,
        primary?.email || reg.leaderEmail,
        primary?.phone || '',
        primary?.usn || '',
        primary?.department || '',
        primary?.academicYear || '',
        primary?.college || '',
        membersSummary,
        reg.registeredAt,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csvContent = [headers.map(escapeCsvCell).join(','), ...rows].join(
      '\n'
    );
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `eventify-registrations-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setToast({
      type: 'success',
      title: 'CSV Exported',
      message: `Exported ${filteredRegistrations.length} registration record(s).`,
    });
  }

  function clearFilters() {
    setSearchQuery('');
    setEventFilter('All');
    setTypeFilter('All');
    setDepartmentFilter('All');
    setYearFilter('All');
    setDateFilter('');
    setStatusFilter('All');
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manage Registrations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review individual &amp; team submissions, approve passes, and
            export participant rosters.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setActiveView('registrations')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeView === 'registrations'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Registrations
            </button>
            <button
              type="button"
              onClick={() => setActiveView('teams')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeView === 'teams'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Teams ({teamsOverview?.summary?.incompleteCount || 0} Incomplete)
            </button>
            <button
              type="button"
              onClick={() => setActiveView('waitlist')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeView === 'waitlist'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Waitlist ({(waitlistData.entries || []).filter((w) => ['waiting', 'offered'].includes(w.status)).length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setVerifyModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <QrCode className="h-3.5 w-3.5" />
            QR Gate Check-In
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <FilterX className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          )}
          <button
            type="button"
            disabled={filteredRegistrations.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          title="Active Registrations"
          value={activeRegs.length}
          subtitle={`${enrichedRegistrations.length} total records in history`}
          icon={ClipboardList}
          variant="indigo"
        />
        <StatsCard
          title="Active Participants"
          value={totalActiveParticipants}
          subtitle="Leaders + members occupying seats"
          icon={Users}
          variant="emerald"
        />
        <StatsCard
          title="Pending Review"
          value={pendingCount}
          subtitle="Awaiting admin decision"
          icon={CalendarDays}
          variant="amber"
        />
      </div>

      {/* Search, Filters & Sort Toolbar */}
      <div className="space-y-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, event, team, name, email, or USN..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2.5 pr-9 pl-10 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-4">
            <select
              aria-label="Filter by event"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="All">All Events</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title}
                </option>
              ))}
            </select>
          </div>

          <div className="relative lg:col-span-3">
            <ArrowUpDown className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select
              aria-label="Sort registrations"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3 pl-8 text-sm font-medium text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="latest">Sort: Latest Registrations</option>
              <option value="oldest">Sort: Oldest Registrations</option>
              <option value="teamSize">Sort: Team Size</option>
              <option value="eventName">Sort: Event Name</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Filter by registration type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="All">All Types</option>
            <option value="individual">Individual</option>
            <option value="team">Team</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
          >
            <option value="All">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            aria-label="Filter by department"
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
            aria-label="Filter by academic year"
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

          <input
            type="date"
            aria-label="Filter by registration date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {/* Table, Loading, or Empty State */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading registrations from MongoDB...
        </div>
      ) : filteredRegistrations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <SearchX className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No registration records match
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {hasFilters
              ? 'Try clearing or adjusting your search terms and filters.'
              : 'No student registrations have been submitted yet.'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3.5">Reg. ID</th>
                  <th className="px-4 py-3.5">Event Name</th>
                  <th className="px-4 py-3.5">Team Name</th>
                  <th className="px-4 py-3.5">Leader / Student</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Participants</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Event Pass</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedRegistrations.map((reg) => {
                  const statusClass =
                    STATUS_BADGES[reg.status] || STATUS_BADGES.pending;
                  const passInfo = reg.passSummary;
                  const passBadge =
                    PASS_BADGES[passInfo?.status] ||
                    'bg-slate-100 text-slate-600 ring-1 ring-slate-200';
                  return (
                    <tr
                      key={reg.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                          {reg.id}
                        </code>
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3.5 font-medium text-slate-900">
                        {reg.eventTitle}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-700">
                        {reg.teamName || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-slate-900">
                          {reg.leaderName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {reg.leaderEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 capitalize">
                          {reg.registrationType}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center text-xs font-bold text-slate-800">
                        {reg.participantCount}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                        {formatDateTime(reg.registeredAt)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${statusClass}`}
                        >
                          {reg.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {passInfo ? (
                          <div>
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${passBadge}`}
                            >
                              {passInfo.status}
                            </span>
                            <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                              {passInfo.passCode}
                              {reg.registrationType === 'team'
                                ? ` (${passInfo.checkedInCount || 0}/${passInfo.totalParticipants || reg.participantCount})`
                                : ''}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Not issued
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailsTarget(reg)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Details
                          </button>

                          {reg.status !== 'approved' && (
                            <button
                              type="button"
                              title="Approve"
                              onClick={() =>
                                handleStatusAction(reg, 'approved')
                              }
                              className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 transition hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {reg.status !== 'pending' && (
                            <button
                              type="button"
                              title="Mark Pending"
                              onClick={() => handleStatusAction(reg, 'pending')}
                              className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700 transition hover:bg-amber-100"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {reg.status !== 'rejected' && (
                            <button
                              type="button"
                              title="Reject"
                              onClick={() =>
                                handleStatusAction(reg, 'rejected')
                              }
                              className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 transition hover:bg-red-100"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {reg.status === 'approved' && (
                            <button
                              type="button"
                              title="Reissue Pass"
                              onClick={() => handleReissuePass(reg)}
                              className="rounded-lg border border-indigo-200 bg-indigo-50 p-1.5 text-indigo-700 transition hover:bg-indigo-100"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {reg.status === 'approved' &&
                            passInfo?.status === 'active' && (
                              <button
                                type="button"
                                title="Revoke Pass"
                                onClick={() => handleRevokePassClick(reg)}
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-100"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filteredRegistrations.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
              <span>
                Showing{' '}
                <strong className="text-slate-900">
                  {(safePage - 1) * PAGE_SIZE + 1}
                </strong>
                –
                <strong className="text-slate-900">
                  {Math.min(
                    safePage * PAGE_SIZE,
                    filteredRegistrations.length
                  )}
                </strong>{' '}
                of{' '}
                <strong className="text-slate-900">
                  {filteredRegistrations.length}
                </strong>{' '}
                registrations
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

      {activeView === 'teams' && teamsOverview && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatsCard
              title="Registered Teams"
              value={teamsOverview.summary?.totalRegisteredTeams || 0}
              subtitle="Submitted team registrations"
              icon={Users}
              variant="indigo"
            />
            <StatsCard
              title="Forming Draft Teams"
              value={teamsOverview.summary?.totalFormingTeams || 0}
              subtitle="Recruiting members before submission"
              icon={ClipboardList}
              variant="amber"
            />
            <StatsCard
              title="Incomplete / Size Issues"
              value={teamsOverview.summary?.incompleteCount || 0}
              subtitle="Teams currently below minTeamSize"
              icon={AlertTriangle}
              variant="amber"
            />
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                Forming &amp; Registered Teams Monitor
              </h2>
              <p className="text-xs text-slate-500">
                Inspect team leaders, member rosters, incomplete forming teams, and event team-size rules.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Team</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Leader</th>
                    <th className="px-4 py-3">Members</th>
                    <th className="px-4 py-3">Size Rule</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    ...(teamsOverview.formingTeams || []),
                    ...(teamsOverview.registeredTeams || []),
                  ].map((team) => (
                    <tr key={`${team.source}-${team.id}`} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <code className="font-mono text-[11px] font-bold text-indigo-700">
                          {team.id}
                        </code>
                        <p className="mt-0.5 font-bold text-slate-900">
                          {team.teamName}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">
                        {team.eventTitle}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {team.leader?.name || '—'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {team.leader?.email || ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-800">
                          {team.memberCount} total ({team.members?.length || 0} members + leader)
                        </p>
                        <p className="max-w-[220px] truncate text-[11px] text-slate-500">
                          {(team.members || []).map((m) => m.name).join(', ') || 'No members added yet'}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {team.isIncomplete ? (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                            Incomplete ({team.memberCount}/{team.minTeamSize} min)
                          </span>
                        ) : team.isSizeValid ? (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            Valid ({team.minTeamSize}–{team.maxTeamSize})
                          </span>
                        ) : (
                          <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
                            Size Violation
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap capitalize">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {team.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {activeView === 'waitlist' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Smart Waitlist Queue
              </h2>
              <p className="text-xs text-slate-500">
                FIFO queue ordered by timestamp. Seats are offered automatically when registrations are cancelled or rejected.
              </p>
            </div>
            {eventFilter !== 'All' && (
              <button
                type="button"
                onClick={async () => {
                  const res = await processEventWaitlistAdmin(eventFilter);
                  await refreshData();
                  setToast({
                    type: 'info',
                    title: 'Waitlist Processed',
                    message: `${res.offeredCount || 0} offer(s) sent, ${res.expiredCount || 0} expired.`,
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Process Offers for Selected Event
              </button>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Code &amp; Pos</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Applicant / Team</th>
                    <th className="px-4 py-3">Participants</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Offer Expiry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(waitlistData.entries || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        No waitlist entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    (waitlistData.entries || []).map((w) => (
                      <tr key={w.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <code className="font-mono font-bold text-indigo-700">
                            {w.waitlistCode}
                          </code>
                          {w.position ? (
                            <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                              #{w.position}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {w.event?.title || 'Event'}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">
                            {w.teamName || w.participants?.[0]?.name || w.submittedByEmail}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {w.submittedByEmail} ({w.registrationType})
                          </p>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-800">
                          {w.participantCount}
                        </td>
                        <td className="px-4 py-3 capitalize">
                          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {w.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {w.offerExpiresAt
                            ? formatDateTime(w.offerExpiresAt)
                            : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      <RegistrationDetailsModal
        registration={detailsTarget}
        eventTitle={detailsTarget?.eventTitle}
        eventCategory={detailsTarget?.eventCategory}
        eventDate={detailsTarget?.eventDate}
        onClose={() => setDetailsTarget(null)}
        onStatusAction={handleStatusAction}
        onRevokePass={handleRevokePassClick}
        onReissuePass={handleReissuePass}
        formatDate={formatDateTime}
      />

      <PassVerificationModal
        isOpen={verifyModalOpen}
        events={events}
        onClose={() => setVerifyModalOpen(false)}
        onVerified={async () => {
          await refreshData();
        }}
      />

      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 capitalize">
              {confirmAction.nextStatus === 'revoke_pass'
                ? 'Revoke Event Pass?'
                : `${confirmAction.nextStatus} Registration?`}
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              {confirmAction.nextStatus === 'revoke_pass' ? (
                <>
                  Revoke active QR pass{' '}
                  <code className="font-semibold">
                    {confirmAction.registration.passSummary?.passCode}
                  </code>{' '}
                  for registration{' '}
                  <code className="font-semibold">
                    {confirmAction.registration.id}
                  </code>
                  ? The existing QR code will immediately stop working at gate
                  verification.
                </>
              ) : (
                <>
                  Are you sure you want to mark registration{' '}
                  <code className="font-semibold">
                    {confirmAction.registration.id}
                  </code>{' '}
                  as <strong>{confirmAction.nextStatus}</strong>? Inactive
                  registrations do not consume event capacity.
                </>
              )}
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Keep Current
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction.nextStatus === 'revoke_pass') {
                    applyRevokePass(confirmAction.registration);
                  } else {
                    applyStatusUpdate(
                      confirmAction.registration,
                      confirmAction.nextStatus
                    );
                  }
                  setConfirmAction(null);
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white capitalize hover:bg-red-700"
              >
                {confirmAction.nextStatus === 'revoke_pass'
                  ? 'Confirm Revoke'
                  : `Confirm ${confirmAction.nextStatus}`}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
