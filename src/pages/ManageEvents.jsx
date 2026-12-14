import {
  ArrowUpDown,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  LayoutGrid,
  List,
  MapPin,
  Pencil,
  PlusCircle,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import DeleteEventModal from '../components/DeleteEventModal';
import EventDetailsModal from '../components/EventDetailsModal';
import EventFormModal from '../components/EventFormModal';
import EventMediaBanner, { CATEGORY_STYLES } from '../components/EventMediaBanner';
import StatsCard from '../components/StatsCard';
import {
  EVENT_CATEGORIES,
  createEvent,
  getAllEvents,
  removeEvent,
  updateEvent,
} from '../services/eventService';

const FILTER_CATEGORIES = ['All', ...EVENT_CATEGORIES];

export default function ManageEvents() {
  const [events, setEvents] = useState(() => getAllEvents());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('date-asc');
  const [viewMode, setViewMode] = useState('grid');

  // Modal states
  const [formModal, setFormModal] = useState({
    isOpen: false,
    mode: 'create',
    event: null,
  });
  const [detailsEvent, setDetailsEvent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [feedback, setFeedback] = useState(null);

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

  function showFeedback(type, message) {
    setFeedback({ type, message });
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

  function handleFormSubmit(formData) {
    if (formModal.mode === 'edit' && formModal.event) {
      const result = updateEvent(formModal.event.id, formData);
      if (result.success) {
        setEvents(result.events);
        closeFormModal();
        showFeedback('success', `Updated "${result.event.title}" successfully.`);
      }
      return result;
    }

    const result = createEvent(formData);
    if (result.success) {
      setEvents(result.events);
      closeFormModal();
      showFeedback('success', `Created "${result.event.title}" successfully.`);
    }
    return result;
  }

  function handleConfirmDelete(eventId) {
    const result = removeEvent(eventId);
    if (result.success) {
      setEvents(result.events);
      setDeleteTarget(null);
      showFeedback('success', 'Event deleted successfully.');
    } else {
      showFeedback('error', result.message || 'Unable to delete event.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manage Events
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, inspect, and organize all college events from one
            place.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-indigo-700"
        >
          <PlusCircle className="h-4 w-4" />
          Create Event
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="rounded-lg p-1 opacity-70 transition hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          title="Total Events"
          value={events.length}
          subtitle={`${filteredEvents.length} shown in current view`}
          icon={CalendarDays}
          variant="indigo"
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
      <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, venue, organizer, or description..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pr-3.5 pl-10 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex items-center">
              <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Sort events"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-8 text-xs font-medium text-slate-700 outline-none transition focus:border-indigo-500"
              >
                <option value="date-asc">Date: Soonest First</option>
                <option value="date-desc">Date: Latest First</option>
                <option value="created-desc">Recently Created</option>
              </select>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Card grid view"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'grid'
                    ? 'bg-white text-indigo-600 shadow-2xs'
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
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'table'
                    ? 'bg-white text-indigo-600 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs font-medium text-slate-400">Category:</span>
          {FILTER_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-150 ${
                selectedCategory === category
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CalendarDays className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-700">
            No events match your current search or filter.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your filters or create a new event.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {(searchQuery || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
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
            const fillPercent = Math.min(
              100,
              Math.round((event.registeredCount / capacity) * 100)
            );

            return (
              <article
                key={event.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
              >
                <div className="relative">
                  <EventMediaBanner
                    image={event.image}
                    title={event.title}
                    category={event.category}
                    className="h-40 w-full"
                  />
                  <span
                    className={`absolute top-3 left-3 rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-xs ${style.badge}`}
                  >
                    {event.category}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <h3 className="line-clamp-1 text-base font-semibold text-slate-900 transition-colors group-hover:text-indigo-700">
                      {event.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
                      {event.description}
                    </p>

                    <div className="mt-4 space-y-1.5 text-xs text-slate-500">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {event.date}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {event.time}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{event.venue}</span>
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          Capacity
                        </span>
                        <span className="font-semibold text-slate-700">
                          {event.registeredCount} / {event.capacity} (
                          {fillPercent}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            fillPercent >= 90 ? 'bg-amber-500' : 'bg-indigo-600'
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
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5 text-slate-500" />
                      Details
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(event)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(event)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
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
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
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

                  return (
                    <tr
                      key={event.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <EventMediaBanner
                            image={event.image}
                            title={event.title}
                            category={event.category}
                            className="h-11 w-14 shrink-0 rounded-lg"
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
                        <p className="font-medium text-slate-800">
                          {event.date}
                        </p>
                        <p className="text-slate-500">{event.time}</p>
                      </td>
                      <td className="max-w-[180px] truncate px-5 py-3.5 text-xs text-slate-600">
                        {event.venue}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-700">
                        {event.registeredCount} / {event.capacity}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailsEvent(event)}
                            title="View Details"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-100"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(event)}
                            title="Edit Event"
                            className="rounded-lg border border-indigo-200 bg-indigo-50 p-1.5 text-indigo-700 transition-colors hover:bg-indigo-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(event)}
                            title="Delete Event"
                            className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 transition-colors hover:bg-red-100"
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

      {/* Delete Confirmation Modal */}
      <DeleteEventModal
        event={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
