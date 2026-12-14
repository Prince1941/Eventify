import { CalendarPlus, CalendarX2, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import EventCard from '../components/EventCard';
import EventDetailsModal from '../components/EventDetailsModal';
import EventModal from '../components/EventModal';
import Button from '../components/ui/Button';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../context/ToastContext';
import {
  addEvent,
  deleteEvent,
  getEvents,
  updateEvent,
} from '../services/storage';

const CATEGORIES = [
  'All',
  'Technical',
  'Cultural',
  'Workshop',
  'Sports',
  'Seminar',
];

export default function ManageEventsPage() {
  const { toast } = useToast();

  const [events, setEvents] = useState(() => getEvents());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [detailsEvent, setDetailsEvent] = useState(null);
  const [eventToDelete, setEventToDelete] = useState(null);

  const filteredEvents = events.filter((event) => {
    const matchesCategory =
      selectedCategory === 'All' || event.category === selectedCategory;
    const q = searchQuery.toLowerCase();
    const matchesQuery =
      event.title.toLowerCase().includes(q) ||
      event.venue.toLowerCase().includes(q) ||
      event.organizer.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  function handleOpenCreate() {
    setEditingEvent(null);
    setIsFormModalOpen(true);
  }

  function handleOpenEdit(event) {
    setEditingEvent(event);
    setIsFormModalOpen(true);
  }

  function handleSaveEvent(formData) {
    if (editingEvent) {
      const updated = updateEvent(editingEvent.id, formData);
      setEvents(getEvents());
      if (updated) {
        toast.success('Event updated', `"${updated.title}" has been saved.`);
      }
    } else {
      const created = addEvent(formData);
      setEvents(getEvents());
      toast.success('Event created', `"${created.title}" is now live.`);
    }
  }

  function handleConfirmDelete() {
    if (!eventToDelete) return;
    const title = eventToDelete.title;
    const updated = deleteEvent(eventToDelete.id);
    setEvents(updated);
    setEventToDelete(null);
    toast.success('Event deleted', `"${title}" has been removed.`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Manage Events
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, or delete college events ({events.length} active).
          </p>
        </div>

        <Button variant="primary" onClick={handleOpenCreate}>
          <Plus className="h-4 w-4" />
          Create Event
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events to manage..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 py-2 pr-3.5 pl-10 text-sm outline-none transition-all focus:border-indigo-500 focus:bg-white focus:ring-3 focus:ring-indigo-100"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                selectedCategory === category
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      {/* Event Grid */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          {events.length === 0 ? (
            <>
              <CalendarPlus className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <h2 className="text-base font-semibold text-slate-800">
                No events created yet
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Publish your first event to start collecting student
                registrations.
              </p>
              <Button onClick={handleOpenCreate} className="mt-5">
                <Plus className="h-4 w-4" />
                Create Event
              </Button>
            </>
          ) : (
            <>
              <CalendarX2 className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <h2 className="text-base font-semibold text-slate-800">
                No events match your filter
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Try adjusting your search or category selection.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((event, idx) => (
            <EventCard
              key={event.id}
              index={idx}
              event={event}
              onViewDetails={(evt) => setDetailsEvent(evt)}
              onEdit={handleOpenEdit}
              onDelete={(evt) => setEventToDelete(evt)}
            />
          ))}
        </div>
      )}

      <EventModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingEvent(null);
        }}
        onSave={handleSaveEvent}
        initialEvent={editingEvent}
      />

      <EventDetailsModal
        event={detailsEvent}
        isOpen={Boolean(detailsEvent)}
        onClose={() => setDetailsEvent(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(eventToDelete)}
        onClose={() => setEventToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Event?"
        message={`Are you sure you want to delete "${eventToDelete?.title}"? All associated student registrations will also be removed.`}
        confirmLabel="Delete Event"
      />
    </div>
  );
}
