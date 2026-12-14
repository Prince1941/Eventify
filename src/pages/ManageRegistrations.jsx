import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  FilterX,
  Search,
  SearchX,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import RegistrationDetailsModal from '../components/RegistrationDetailsModal';
import StatsCard from '../components/StatsCard';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../context/ToastContext';
import { DEMO_USERS } from '../data/initialData';
import {
  cancelRegistration,
  getEvents,
  getRegistrations,
} from '../services/storage';

const CATEGORY_OPTIONS = [
  'All',
  'Technical',
  'Cultural',
  'Workshop',
  'Sports',
  'Seminar',
  'Other',
];

const CATEGORY_BADGES = {
  Technical: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100',
  Cultural: 'bg-violet-50 text-violet-700 ring-1 ring-violet-100',
  Workshop: 'bg-blue-50 text-blue-700 ring-1 ring-blue-100',
  Sports: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  Seminar: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  Other: 'bg-teal-50 text-teal-700 ring-1 ring-teal-100',
};

const PAGE_SIZE = 8;

function formatDateTime(isoString) {
  if (!isoString) return '—';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function isPastEvent(event) {
  if (!event) return false;
  if (event.status === 'Completed' || event.status === 'Past') return true;
  if (event.status === 'Upcoming') return false;
  const today = new Date().toISOString().slice(0, 10);
  return Boolean(event.date && event.date < today);
}

export default function ManageRegistrations() {
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getEvents());
  const [registrations, setRegistrations] = useState(() => getRegistrations());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEventId, setSelectedEventId] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [timeframeFilter, setTimeframeFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [detailsTarget, setDetailsTarget] = useState(null);
  const [pendingRemoval, setPendingRemoval] = useState(null);

  const eventsById = useMemo(
    () => new Map(events.map((evt) => [evt.id, evt])),
    [events]
  );

  const usersByEmail = useMemo(
    () => new Map(DEMO_USERS.map((usr) => [usr.email.toLowerCase(), usr])),
    []
  );

  // Only active registrations whose event still exists in storage
  const activeRegistrations = useMemo(
    () =>
      registrations
        .filter((reg) => reg.status !== 'Cancelled')
        .map((reg) => {
          const event = eventsById.get(reg.eventId);
          if (!event || event.status === 'Cancelled') return null;

          const studentEmail = reg.studentEmail || reg.userEmail || '';
          const knownUser = usersByEmail.get(studentEmail.toLowerCase());
          const studentName = reg.studentName || knownUser?.name || studentEmail;

          return {
            id: reg.id,
            eventId: reg.eventId,
            studentId: reg.studentId || knownUser?.id || null,
            studentName,
            studentEmail,
            registeredAt: reg.registeredAt,
            status: reg.status || 'Confirmed',
            eventTitle: event.title,
            eventCategory: event.category || 'Other',
            eventDate: event.date || '—',
            isPast: isPastEvent(event),
          };
        })
        .filter(Boolean)
        .sort((a, b) =>
          String(b.registeredAt || '').localeCompare(String(a.registeredAt || ''))
        ),
    [registrations, eventsById, usersByEmail]
  );

  const filteredRegistrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return activeRegistrations.filter((item) => {
      if (selectedEventId !== 'All' && item.eventId !== selectedEventId) {
        return false;
      }

      if (selectedCategory !== 'All') {
        const knownMain = [
          'Technical',
          'Cultural',
          'Workshop',
          'Sports',
          'Seminar',
        ];
        if (selectedCategory === 'Other') {
          if (
            item.eventCategory !== 'Other' &&
            knownMain.includes(item.eventCategory)
          ) {
            return false;
          }
        } else if (item.eventCategory !== selectedCategory) {
          return false;
        }
      }

      if (timeframeFilter === 'upcoming' && item.isPast) return false;
      if (timeframeFilter === 'past' && !item.isPast) return false;

      if (!q) return true;
      return (
        item.studentName.toLowerCase().includes(q) ||
        item.studentEmail.toLowerCase().includes(q) ||
        item.eventTitle.toLowerCase().includes(q)
      );
    });
  }, [
    activeRegistrations,
    searchQuery,
    selectedEventId,
    selectedCategory,
    timeframeFilter,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRegistrations.length / PAGE_SIZE)
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRegistrations = filteredRegistrations.slice(
    startIndex,
    startIndex + PAGE_SIZE
  );

  const uniqueEventsWithRegistrations = useMemo(
    () => new Set(activeRegistrations.map((reg) => reg.eventId)).size,
    [activeRegistrations]
  );

  const totalSeatsFilled = useMemo(
    () => events.reduce((sum, evt) => sum + (Number(evt.registeredCount) || 0), 0),
    [events]
  );

  const hasSearchQuery = Boolean(searchQuery.trim());
  const hasDropdownFilters =
    selectedEventId !== 'All' ||
    selectedCategory !== 'All' ||
    timeframeFilter !== 'all';
  const hasAnyFilter = hasSearchQuery || hasDropdownFilters;

  function clearFilters() {
    setSearchQuery('');
    setSelectedEventId('All');
    setSelectedCategory('All');
    setTimeframeFilter('all');
    setCurrentPage(1);
  }

  function handleSearchChange(value) {
    setSearchQuery(value);
    setCurrentPage(1);
  }

  function handleEventFilterChange(value) {
    setSelectedEventId(value);
    setCurrentPage(1);
  }

  function handleCategoryFilterChange(value) {
    setSelectedCategory(value);
    setCurrentPage(1);
  }

  function handleTimeframeChange(value) {
    setTimeframeFilter(value);
    setCurrentPage(1);
  }

  function confirmRemoval() {
    if (!pendingRemoval) return;

    const result = cancelRegistration(
      pendingRemoval.eventId,
      pendingRemoval.studentEmail
    );

    if (result.success) {
      toast.success(
        'Registration removed',
        `Removed ${pendingRemoval.studentName} from "${pendingRemoval.eventTitle}".`
      );
      setEvents(getEvents());
      setRegistrations(getRegistrations());
    } else {
      toast.error('Removal failed', result.message);
    }
    setPendingRemoval(null);
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <ShieldCheck className="h-3 w-3" />
            Admin Workspace
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Manage Registrations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect active student registrations, verify event attendance, and
            manage seat allocations.
          </p>
        </div>

        {hasAnyFilter && (
          <Button variant="outline" size="sm" onClick={clearFilters}>
            <FilterX className="h-3.5 w-3.5" />
            Clear Filters
          </Button>
        )}
      </div>

      {/* Live Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          index={0}
          title="Active Registrations"
          value={activeRegistrations.length}
          subtitle="Tracked student records"
          icon={ClipboardList}
          variant="indigo"
          badge="Live"
        />
        <StatsCard
          index={1}
          title="Events With Sign-Ups"
          value={uniqueEventsWithRegistrations}
          subtitle={`Out of ${events.length} active events`}
          icon={CalendarDays}
          variant="emerald"
        />
        <StatsCard
          index={2}
          title="Total Seats Filled"
          value={totalSeatsFilled}
          subtitle="Across all campus events"
          icon={Users}
          variant="amber"
        />
      </div>

      {/* Search & Multi-Filter Toolbar */}
      <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search student name, email, or event name..."
              aria-label="Search registrations"
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2.5 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-all focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-indigo-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleSearchChange('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-3">
            <select
              aria-label="Filter by event name"
              value={selectedEventId}
              onChange={(e) => handleEventFilterChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition-all focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
            >
              <option value="All">All Events</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by event category"
              value={selectedCategory}
              onChange={(e) => handleCategoryFilterChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition-all focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
            >
              {CATEGORY_OPTIONS.map((category) => (
                <option key={category} value={category}>
                  {category === 'All' ? 'All Categories' : category}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by event timeframe"
              value={timeframeFilter}
              onChange={(e) => handleTimeframeChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 outline-none transition-all focus:border-indigo-500 focus:ring-3 focus:ring-indigo-100"
            >
              <option value="all">All Dates</option>
              <option value="upcoming">Upcoming Events</option>
              <option value="past">Past Events</option>
            </select>
          </div>
        </div>
      </div>

      {/* Empty States */}
      {activeRegistrations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
            <ClipboardList className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-800">
            No registrations exist yet
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            Student registrations will appear here as soon as students register
            for campus events.
          </p>
        </div>
      ) : filteredRegistrations.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <SearchX className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-800">
            {hasSearchQuery
              ? `No search results for "${searchQuery.trim()}"`
              : 'No records match your selected filters'}
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            {hasSearchQuery && !hasDropdownFilters
              ? 'Try searching with a different student name, email, or event title.'
              : 'Adjust or clear your active filters to view all registrations.'}
          </p>
          <Button variant="outline" onClick={clearFilters} className="mt-5">
            <FilterX className="h-4 w-4" />
            Clear Filters
          </Button>
        </div>
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {paginatedRegistrations.map((reg) => {
              const catBadge =
                CATEGORY_BADGES[reg.eventCategory] || CATEGORY_BADGES.Other;
              return (
                <div
                  key={reg.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {reg.studentName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {reg.studentEmail}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${catBadge}`}
                    >
                      {reg.eventCategory}
                    </span>
                  </div>

                  <p className="mt-3 text-sm font-medium text-slate-800">
                    {reg.eventTitle}
                  </p>
                  <div className="mt-1.5 space-y-0.5 text-xs text-slate-500">
                    <p>Event date: {reg.eventDate}</p>
                    <p>Registered: {formatDateTime(reg.registeredAt)}</p>
                  </div>

                  <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDetailsTarget(reg)}
                      className="flex-1"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Details
                    </Button>
                    <Button
                      size="sm"
                      variant="dangerOutline"
                      onClick={() => setPendingRemoval(reg)}
                      className="flex-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop & Tablet Data Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50/90 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Student Name</th>
                    <th className="px-5 py-3.5">Student Email</th>
                    <th className="px-5 py-3.5">Event Name</th>
                    <th className="px-5 py-3.5">Event Category</th>
                    <th className="px-5 py-3.5">Event Date</th>
                    <th className="px-5 py-3.5">Registration Date</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedRegistrations.map((reg) => {
                    const catBadge =
                      CATEGORY_BADGES[reg.eventCategory] ||
                      CATEGORY_BADGES.Other;
                    return (
                      <tr
                        key={reg.id}
                        className="transition-colors duration-150 hover:bg-slate-50/80"
                      >
                        <td className="px-5 py-4 font-semibold text-slate-900">
                          {reg.studentName}
                        </td>
                        <td className="px-5 py-4 text-xs text-slate-600">
                          {reg.studentEmail}
                        </td>
                        <td className="max-w-[240px] truncate px-5 py-4 font-medium text-slate-800">
                          {reg.eventTitle}
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${catBadge}`}
                          >
                            {reg.eventCategory}
                          </span>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-600">
                          {reg.eventDate}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-500">
                          {formatDateTime(reg.registeredAt)}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setDetailsTarget(reg)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View Details
                            </Button>
                            <Button
                              size="sm"
                              variant="dangerOutline"
                              onClick={() => setPendingRemoval(reg)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-xs sm:flex-row">
              <p className="text-xs text-slate-500">
                Showing{' '}
                <span className="font-semibold text-slate-800">
                  {startIndex + 1}
                </span>{' '}
                to{' '}
                <span className="font-semibold text-slate-800">
                  {Math.min(
                    startIndex + PAGE_SIZE,
                    filteredRegistrations.length
                  )}
                </span>{' '}
                of{' '}
                <span className="font-semibold text-slate-800">
                  {filteredRegistrations.length}
                </span>{' '}
                registrations
              </p>

              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={safePage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                  (pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      aria-label={`Page ${pageNum}`}
                      aria-current={pageNum === safePage ? 'page' : undefined}
                      className={`h-8 min-w-8 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                        pageNum === safePage
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {pageNum}
                    </button>
                  )
                )}

                <Button
                  size="sm"
                  variant="outline"
                  disabled={safePage === totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <RegistrationDetailsModal
        registration={detailsTarget}
        isOpen={Boolean(detailsTarget)}
        onClose={() => setDetailsTarget(null)}
        onRequestRemove={(reg) => setPendingRemoval(reg)}
        formatDate={formatDateTime}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingRemoval)}
        onClose={() => setPendingRemoval(null)}
        onConfirm={confirmRemoval}
        title="Remove Registration?"
        message={`Remove ${pendingRemoval?.studentName} (${pendingRemoval?.studentEmail}) from "${pendingRemoval?.eventTitle}"? This will free up 1 seat and update dashboard metrics.`}
        confirmLabel="Yes, Remove"
        cancelLabel="Cancel"
      />
    </div>
  );
}
