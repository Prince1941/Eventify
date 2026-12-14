import { PlusCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Navbar from '../components/Navbar';
import { addEvent, deleteEvent, getEvents } from '../services/storage';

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
  const [events, setEvents] = useState(() => getEvents());
  const [form, setForm] = useState(INITIAL_FORM);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleCreate(e) {
    e.preventDefault();
    addEvent(form);
    setEvents(getEvents());
    setForm(INITIAL_FORM);
  }

  function handleDelete(eventId) {
    const updated = deleteEvent(eventId);
    setEvents(updated);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Manage Events</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create or remove college events (persisted in localStorage).
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleCreate}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-1"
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              Add Event
            </button>
          </form>

          <div className="space-y-3 lg:col-span-2">
            {events.map((event) => (
              <div
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {event.category}
                    </span>
                    <span className="text-xs text-slate-500">
                      {event.date} • {event.time}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                    {event.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {event.venue} • {event.organizer} • {event.registeredCount}/
                    {event.capacity} registered
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(event.id)}
                  className="inline-flex items-center gap-1.5 self-start rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 sm:self-center"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
