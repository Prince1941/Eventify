import {
  ArrowUpDown,
  Award,
  Calendar,
  CalendarDays,
  Clock,
  Eye,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Pencil,
  PlusCircle,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import AttendanceCertificatesModal from '../components/AttendanceCertificatesModal';
import DeleteEventModal from '../components/DeleteEventModal';
import EventDetailsModal from '../components/EventDetailsModal';
import EventFormModal from '../components/EventFormModal';
import EventMediaBanner, { CATEGORY_STYLES } from '../components/EventMediaBanner';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import {
  EVENT_CATEGORIES,
  createEvent,
  getAllEvents,
  getAvailableSeats,
  removeEvent,
  updateEvent,
} from '../services/eventService';

const FILTER_CATEGORIES = ['All', ...EVENT_CATEGORIES];

export default function ManageEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('date-asc');
  const [viewMode, setViewMode] = useState('grid');

  const [formModal, setFormModal] = useState({
    isOpen: false,
    mode: 'create',
    event: null,
  });
  const [detailsEvent, setDetailsEvent] = useState(null);
  const [attendanceEvent, setAttendanceEvent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const loadEvents = useCallback(async () => {
    try {
      setLoadError('');
      const list = await getAllEvents();
      setEvents(list);
    } catch (err) {
      setLoadError(err.message || 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadEvents, 0);
    return () => clearTimeout(id);
  }, [loadEvents]);

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = events.filter((event) => {
      const matchesCategory =
        selectedCategory === 'All' || event.category === selectedCategory;
      const matchesQuery =
        !query ||
        event.title.toLowerCase().includes(query) ||
        event.description.toLowerCase().includes(query) ||
        event.venue.toLowerCase().includes(query) ||
        event.organizer.toLowerCase().includes(query);

      return matchesCategory && matchesQuery;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'date-asc') {
        return (a.date || '').localeCompare(b.date || '');
      }
      if (sortBy === 'date-desc') {
        return (b.date || '').localeCompare(a.date || '');
      }
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [events, searchQuery, selectedCategory, sortBy]);

  const totalCapacity = events.reduce((sum, evt) => sum + evt.capacity, 0);
  const totalRegistered = events.reduce(
    (sum, evt) => sum + evt.registeredCount,
    0
  );
  const hasActiveFilters = Boolean(searchQuery.trim()) || selectedCategory !== 'All';

  function showToast(type, title, message) {
    setToast({ type, title, message });
  }

  function openCreateModal() {
    setFormModal({ isOpen: true, mode: 'create', event: null });
  }

  function openEditModal(event) {
    setFormModal({ isOpen: true, mode: 'edit', event });
  }

  function closeFormModal() {
    setFormModal({ isOpen: false, mode: 'create', event: null });
  }

  async function handleFormSubmit(formData) {
    if (formModal.mode === 'edit' && formModal.event) {
      const result = await updateEvent(formModal.event.id, formData);
      if (result.success) {
        await loadEvents();
        closeFormModal();
        showToast(
          'success',
          'Event Updated',
          `"${result.event.title}" has been saved.`
        );
      } else {
        showToast('error', 'Update Failed', result.message);
      }
      return result;
    }

    const result = await createEvent(formData);
    if (result.success) {
      await loadEvents();
      closeFormModal();
      showToast(
        'success',
        'Event Published',
        `"${result.event.title}" is now live on Eventify.`
      );
    } else {
      showToast('error', 'Creation Failed', result.message);
    }
    return result;
  }

  async function handleConfirmDelete(eventId) {
    const targetTitle = deleteTarget?.title || 'Event';
    const result = await removeEvent(eventId);
    if (result.success) {
      await loadEvents();
      setDeleteTarget(null);
      showToast('success', 'Event Deleted', `"${targetTitle}" was removed.`);
    } else {
      showToast(
        'error',
        'Deletion Blocked',
        result.message || 'Unable to delete event.'
      );
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <Sparkles className="h-3 w-3" />
            Admin Workspace
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Manage Events
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create, edit, inspect, and organize all campus events from one
            unified workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:from-indigo-700 hover:to-violet-700 hover:shadow-md"
        >
          <PlusCircle className="h-4 w-4" />
          Create Event
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          title="Total Events"
          value={events.length}
          subtitle={`${filteredEvents.length} shown in current view`}
          icon={CalendarDays}
          variant="indigo"
          badge="Live"
        />
        <StatsCard
          title="Total Capacity"
          value={totalCapacity}
          subtitle="Available seats across all events"
          icon={Users}
          variant="emerald"
        />
        <StatsCard
          title="Registered Seats"
          value={totalRegistered}
          subtitle={
            totalCapacity > 0
              ? `${Math.round((totalRegistered / totalCapacity) * 100)}% overall occupancy`
              : 'No capacity configured'
          }
          icon={Clock}
          variant="amber"
        />
      </div>

      {/* Search, Filter, Sort & View Controls */}
      <div className="space-y-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, venue, organizer, or description..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-9 pl-10 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex items-center">
              <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Sort events"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3.5 pl-8 text-xs font-semibold text-slate-700 outline-none transition focus:border-indigo-500 focus:bg-white"
              >
                <option value="date-asc">Date: Soonest First</option>
                <option value="date-desc">Date: Latest First</option>
                <option value="created-desc">Recently Created</option>
              </select>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Card grid view"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'grid'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'table'
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">
              Category:
            </span>
            {FILTER_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-150 ${
                  selectedCategory === category
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700'
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {/* Loading or Empty State */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading managed events...
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
            <CalendarDays className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-base font-bold text-slate-900">
            {hasActiveFilters
              ? 'No matching events found'
              : 'No events created yet'}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
            {hasActiveFilters
              ? 'Try adjusting your search keywords or switching category filters to find what you are looking for.'
              : 'Get started by publishing your first college event for students to discover and register.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:from-indigo-700 hover:to-violet-700"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Create Event
            </button>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* Card Grid Layout */
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((event) => {
            const style =
              CATEGORY_STYLES[event.category] || CATEGORY_STYLES.Technical;
            const capacity = Math.max(1, event.capacity || 1);
            const available = getAvailableSeats(event);
            const fillPercent = Math.min(
              100,
              Math.round((event.registeredCount / capacity) * 100)
            );

            return (
              <article
                key={event.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-950/5"
              >
                <div className="relative">
                  <EventMediaBanner
                    image={event.image}
                    title={event.title}
                    category={event.category}
                    className="h-44 w-full"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-transparent" />
                  <span
                    className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-xs ${style.badge}`}
                  >
                    {event.category}
                  </span>
                  <span
                    className={`absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs backdrop-blur-xs ${
                      available === 0
                        ? 'bg-red-50/95 text-red-700'
                        : available <= 10
                          ? 'bg-amber-50/95 text-amber-700'
                          : 'bg-white/95 text-slate-700'
                    }`}
                  >
                    {available === 0 ? 'Full' : `${available} seats left`}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h3 className="line-clamp-1 text-base font-bold tracking-tight text-slate-900 transition-colors group-hover:text-indigo-700">
                      {event.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                      {event.description}
                    </p>

                    <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                          {event.date}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-slate-500">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {event.time}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-500">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{event.venue}</span>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-500">
                        <span>Occupancy</span>
                        <span className="font-semibold text-slate-700">
                          {event.registeredCount} / {event.capacity} (
                          {fillPercent}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            fillPercent >= 90
                              ? 'bg-amber-500'
                              : 'bg-gradient-to-r from-indigo-600 to-violet-600'
                          }`}
                          style={{ width: `${fillPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setDetailsEvent(event)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50/50 hover:text-indigo-700"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAttendanceEvent(event)}
                        title="Attendance & Certificates"
                        aria-label={`Manage attendance and certificates for ${event.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100"
                      >
                        <Award className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(event)}
                        className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(event)}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Table Layout */
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/90 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Date & Time</th>
                  <th className="px-5 py-3.5">Venue</th>
                  <th className="px-5 py-3.5">Capacity</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvents.map((event) => {
                  const style =
                    CATEGORY_STYLES[event.category] ||
                    CATEGORY_STYLES.Technical;
                  const capacity = Math.max(1, event.capacity || 1);
                  const fillPercent = Math.min(
                    100,
                    Math.round((event.registeredCount / capacity) * 100)
                  );

                  return (
                    <tr
                      key={event.id}
                      className="transition-colors hover:bg-indigo-50/30"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <EventMediaBanner
                            image={event.image}
                            title={event.title}
                            category={event.category}
                            className="h-11 w-16 shrink-0 rounded-xl shadow-2xs"
                            iconSize="h-4 w-4"
                          />
                          <div className="min-w-0">
                            <p className="max-w-xs truncate font-semibold text-slate-900">
                              {event.title}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              By {event.organizer}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
                        >
                          {event.category}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        <p className="font-semibold text-slate-800">
                          {event.date}
                        </p>
                        <p className="text-slate-500">{event.time}</p>
                      </td>
                      <td className="max-w-[180px] truncate px-5 py-3.5 text-xs text-slate-600">
                        {event.venue}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="w-28 space-y-1">
                          <p className="text-xs font-semibold text-slate-700">
                            {event.registeredCount} / {event.capacity}
                          </p>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${
                                fillPercent >= 90
                                  ? 'bg-amber-500'
                                  : 'bg-gradient-to-r from-indigo-600 to-violet-600'
                              }`}
                              style={{ width: `${fillPercent}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAttendanceEvent(event)}
                            title="Attendance & Certificates"
                            className="rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 transition-colors hover:bg-emerald-100"
                          >
                            <Award className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailsEvent(event)}
                            title="View Details"
                            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(event)}
                            title="Edit Event"
                            className="rounded-xl border border-indigo-200 bg-indigo-50 p-2 text-indigo-700 transition-colors hover:bg-indigo-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(event)}
                            title="Delete Event"
                            className="rounded-xl border border-red-200 bg-red-50 p-2 text-red-700 transition-colors hover:bg-red-100"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <EventFormModal
        isOpen={formModal.isOpen}
        mode={formModal.mode}
        initialEvent={formModal.event}
        onClose={closeFormModal}
        onSubmit={handleFormSubmit}
      />

      {/* Event Details Modal */}
      <EventDetailsModal
        event={detailsEvent}
        onClose={() => setDetailsEvent(null)}
        onEdit={openEditModal}
      />

      {/* Attendance & Certificates Modal */}
      <AttendanceCertificatesModal
        event={attendanceEvent}
        onClose={() => setAttendanceEvent(null)}
        onToast={showToast}
      />

      {/* Delete Confirmation Modal */}
      <DeleteEventModal
        event={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Floating Toast Notification */}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
