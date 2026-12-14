import { useState } from 'react';
import Button from './ui/Button';
import Modal from './ui/Modal';

const EMPTY_FORM = {
  title: '',
  category: 'Technical',
  date: '2026-04-20',
  time: '10:00 AM',
  venue: '',
  organizer: '',
  capacity: 100,
  description: '',
};

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:border-indigo-500 focus:outline-none focus:ring-3 focus:ring-indigo-100';

function getInitialForm(initialEvent) {
  if (!initialEvent) return EMPTY_FORM;
  return {
    title: initialEvent.title || '',
    category: initialEvent.category || 'Technical',
    date: initialEvent.date || '2026-04-20',
    time: initialEvent.time || '10:00 AM',
    venue: initialEvent.venue || '',
    organizer: initialEvent.organizer || '',
    capacity: initialEvent.capacity || 100,
    description: initialEvent.description || '',
  };
}

function EventForm({ initialEvent, isEditing, onClose, onSave }) {
  const [form, setForm] = useState(() => getInitialForm(initialEvent));
  const [errors, setErrors] = useState({});

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  }

  function validate() {
    const nextErrors = {};
    if (!form.title.trim() || form.title.trim().length < 4) {
      nextErrors.title = 'Please enter an event title (at least 4 characters).';
    }
    if (!form.date) {
      nextErrors.date = 'Event date is required.';
    }
    if (!form.time.trim()) {
      nextErrors.time = 'Event time is required.';
    }
    if (!form.venue.trim()) {
      nextErrors.venue = 'Venue is required.';
    }
    if (!form.organizer.trim()) {
      nextErrors.organizer = 'Organizer name is required.';
    }
    const cap = Number(form.capacity);
    if (!cap || cap < 10 || cap > 5000) {
      nextErrors.capacity = 'Capacity must be between 10 and 5000.';
    }
    if (!form.description.trim() || form.description.trim().length < 15) {
      nextErrors.description =
        'Please provide a clear description (at least 15 characters).';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;

    onSave({
      ...form,
      title: form.title.trim(),
      venue: form.venue.trim(),
      organizer: form.organizer.trim(),
      description: form.description.trim(),
      capacity: Number(form.capacity),
    });
    onClose();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <label
          htmlFor="event-title"
          className="mb-1.5 block text-xs font-semibold text-slate-700"
        >
          Event Title
        </label>
        <input
          id="event-title"
          name="title"
          value={form.title}
          onChange={handleChange}
          placeholder="e.g., Robotics & Autonomous Systems Expo"
          className={`${INPUT_CLASS} ${
            errors.title ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : ''
          }`}
        />
        {errors.title && (
          <p className="mt-1 text-xs font-medium text-red-600">{errors.title}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="event-category"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Category
          </label>
          <select
            id="event-category"
            name="category"
            value={form.category}
            onChange={handleChange}
            className={INPUT_CLASS}
          >
            <option value="Technical">Technical</option>
            <option value="Cultural">Cultural</option>
            <option value="Workshop">Workshop</option>
            <option value="Sports">Sports</option>
            <option value="Seminar">Seminar</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="event-capacity"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Seat Capacity
          </label>
          <input
            id="event-capacity"
            name="capacity"
            type="number"
            min="10"
            max="5000"
            value={form.capacity}
            onChange={handleChange}
            className={`${INPUT_CLASS} ${
              errors.capacity ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : ''
            }`}
          />
          {errors.capacity && (
            <p className="mt-1 text-xs font-medium text-red-600">
              {errors.capacity}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="event-date"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Date
          </label>
          <input
            id="event-date"
            name="date"
            type="date"
            value={form.date}
            onChange={handleChange}
            className={INPUT_CLASS}
          />
          {errors.date && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.date}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="event-time"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Time
          </label>
          <input
            id="event-time"
            name="time"
            value={form.time}
            onChange={handleChange}
            placeholder="10:00 AM"
            className={INPUT_CLASS}
          />
          {errors.time && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.time}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="event-venue"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Venue
          </label>
          <input
            id="event-venue"
            name="venue"
            value={form.venue}
            onChange={handleChange}
            placeholder="e.g., Main Innovation Auditorium"
            className={INPUT_CLASS}
          />
          {errors.venue && (
            <p className="mt-1 text-xs font-medium text-red-600">{errors.venue}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="event-organizer"
            className="mb-1.5 block text-xs font-semibold text-slate-700"
          >
            Organizer
          </label>
          <input
            id="event-organizer"
            name="organizer"
            value={form.organizer}
            onChange={handleChange}
            placeholder="e.g., IEEE Student Branch"
            className={INPUT_CLASS}
          />
          {errors.organizer && (
            <p className="mt-1 text-xs font-medium text-red-600">
              {errors.organizer}
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="event-description"
          className="mb-1.5 block text-xs font-semibold text-slate-700"
        >
          Event Description
        </label>
        <textarea
          id="event-description"
          name="description"
          rows="3"
          value={form.description}
          onChange={handleChange}
          placeholder="Describe key highlights, agenda, and eligibility..."
          className={INPUT_CLASS}
        />
        {errors.description && (
          <p className="mt-1 text-xs font-medium text-red-600">
            {errors.description}
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse justify-end gap-2.5 border-t border-slate-100 pt-4 sm:flex-row">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          {isEditing ? 'Save Changes' : 'Publish Event'}
        </Button>
      </div>
    </form>
  );
}

export default function EventModal({
  isOpen,
  onClose,
  onSave,
  initialEvent = null,
}) {
  const isEditing = Boolean(initialEvent);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Event' : 'Create New Event'}
      subtitle={
        isEditing
          ? 'Update event schedule, capacity, or venue details.'
          : 'Publish a new college event to the campus catalog.'
      }
      size="lg"
    >
      <EventForm
        key={initialEvent?.id || 'create'}
        initialEvent={initialEvent}
        isEditing={isEditing}
        onClose={onClose}
        onSave={onSave}
      />
    </Modal>
  );
}
