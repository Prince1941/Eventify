import { PlusCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import EventCard from '../components/EventCard';
import { createEvent, getAllEvents, removeEvent } from '../services/eventService';

const INITIAL_FORM = {
  title: '',
  category: 'Technical',
  date: '2026-04-20',
  time: '10:00 AM',
  venue: '',
  organizer: '',
  capacity: 100,
  description: '',
};

export default function ManageEventsPage() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);

  const loadEvents = useCallback(async () => {
    try {
      const list = await getAllEvents();
      setEvents(list);
    } catch {
      // Ignore error
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadEvents, 0);
    return () => clearTimeout(id);
  }, [loadEvents]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    const res = await createEvent(form);
    if (res.success) {
      await loadEvents();
      setForm(INITIAL_FORM);
    }
  }

  async function handleDelete(eventId) {
    const res = await removeEvent(eventId);
    if (res.success) {
      await loadEvents();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Manage Events
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Create new college events or remove existing ones.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleCreate}
          className="h-fit space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-1"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Create New Event
          </h2>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Event Title
            </label>
            <input
              name="title"
              required
              value={form.title}
              onChange={handleChange}
              placeholder="e.g., Robotics Expo 2026"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500"
              >
                <option value="Technical">Technical</option>
                <option value="Cultural">Cultural</option>
                <option value="Workshop">Workshop</option>
                <option value="Sports">Sports</option>
                <option value="Seminar">Seminar</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Capacity
              </label>
              <input
                name="capacity"
                type="number"
                min="10"
                required
                value={form.capacity}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Date
              </label>
              <input
                name="date"
                type="date"
                required
                value={form.date}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Time
              </label>
              <input
                name="time"
                required
                value={form.time}
                onChange={handleChange}
                placeholder="10:00 AM"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              name="venue"
              required
              value={form.venue}
              onChange={handleChange}
              placeholder="e.g., Auditorium Hall A"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Organizer
            </label>
            <input
              name="organizer"
              required
              value={form.organizer}
              onChange={handleChange}
              placeholder="e.g., IEEE Student Branch"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Description
            </label>
            <textarea
              name="description"
              rows="3"
              required
              value={form.description}
              onChange={handleChange}
              placeholder="Brief summary of the event..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
          >
            <PlusCircle className="h-4 w-4" />
            Add Event
          </button>
        </form>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-2">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onDelete={handleDelete}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
