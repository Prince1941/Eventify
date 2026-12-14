import { Image as ImageIcon, PlusCircle, Save, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EVENT_CATEGORIES } from '../services/eventService';
import EventMediaBanner from './EventMediaBanner';

const EMPTY_FORM = {
  title: '',
  description: '',
  category: 'Technical',
  date: '',
  time: '',
  venue: '',
  organizer: '',
  capacity: '100',
  image: '',
};

function isValidImageUrl(url) {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return /^(https?:\/\/|\/)/i.test(trimmed);
}

export default function EventFormModal({
  isOpen,
  mode = 'create',
  initialEvent = null,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (mode === 'edit' && initialEvent) {
      setForm({
        title: initialEvent.title || '',
        description: initialEvent.description || '',
        category: initialEvent.category || 'Technical',
        date: initialEvent.date || '',
        time: initialEvent.time || '',
        venue: initialEvent.venue || '',
        organizer: initialEvent.organizer || '',
        capacity: String(initialEvent.capacity ?? 100),
        image: initialEvent.image || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setErrors({});
    setSubmitError('');
  }, [isOpen, mode, initialEvent]);

  if (!isOpen) return null;

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (submitError) {
      setSubmitError('');
    }
  }

  function validateForm() {
    const nextErrors = {};

    if (!form.title.trim()) {
      nextErrors.title = 'Event title is required.';
    } else if (form.title.trim().length < 3) {
      nextErrors.title = 'Title must be at least 3 characters.';
    }

    if (!form.description.trim()) {
      nextErrors.description = 'Event description is required.';
    } else if (form.description.trim().length < 10) {
      nextErrors.description = 'Description must be at least 10 characters.';
    }

    if (!EVENT_CATEGORIES.includes(form.category)) {
      nextErrors.category = 'Please select a valid category.';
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
      nextErrors.organizer = 'Organizer is required.';
    }

    const capacityNum = Number(form.capacity);
    if (!form.capacity || !Number.isInteger(capacityNum) || capacityNum < 1) {
      nextErrors.capacity = 'Capacity must be a whole number of at least 1.';
    } else if (
      mode === 'edit' &&
      initialEvent &&
      capacityNum < (initialEvent.registeredCount || 0)
    ) {
      nextErrors.capacity = `Capacity cannot be less than ${initialEvent.registeredCount} existing registration(s).`;
    }

    if (!isValidImageUrl(form.image)) {
      nextErrors.image =
        'Enter a valid image URL starting with http://, https://, or /.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validateForm()) return;

    const result = onSubmit(form);
    if (result && !result.success) {
      setSubmitError(result.message || 'Unable to save event.');
    }
  }

  const isEdit = mode === 'edit';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-form-modal-title"
    >
      <div className="animate-modal-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="event-form-modal-title"
                className="text-lg font-bold tracking-tight text-slate-900"
              >
                {isEdit ? 'Edit Event' : 'Create New Event'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEdit
                  ? 'Update event details and save changes to the campus portal.'
                  : 'Fill in the event details below to publish a new campus event.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto p-6">
          {submitError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {submitError}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="evt-title"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Event Title <span className="text-red-500">*</span>
              </label>
              <input
                id="evt-title"
                name="title"
                value={form.title}
                onChange={handleChange}
                placeholder="e.g., Robotics Expo 2026"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
                  errors.title
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                }`}
              />
              {errors.title && (
                <p className="mt-1 text-xs text-red-600">{errors.title}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="evt-description"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Event Description <span className="text-red-500">*</span>
              </label>
              <textarea
                id="evt-description"
                name="description"
                rows={3}
                value={form.description}
                onChange={handleChange}
                placeholder="Provide a clear overview of the event, agenda, and who should attend..."
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
                  errors.description
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                    : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                }`}
              />
              {errors.description && (
                <p className="mt-1 text-xs text-red-600">
                  {errors.description}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="evt-category"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  id="evt-category"
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  {EVENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                {errors.category && (
                  <p className="mt-1 text-xs text-red-600">{errors.category}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="evt-capacity"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Registration Capacity <span className="text-red-500">*</span>
                </label>
                <input
                  id="evt-capacity"
                  name="capacity"
                  type="number"
                  min={1}
                  value={form.capacity}
                  onChange={handleChange}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
                    errors.capacity
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
                {errors.capacity && (
                  <p className="mt-1 text-xs text-red-600">{errors.capacity}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="evt-date"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Event Date <span className="text-red-500">*</span>
                </label>
                <input
                  id="evt-date"
                  name="date"
                  type="date"
                  value={form.date}
                  onChange={handleChange}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
                    errors.date
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
                {errors.date && (
                  <p className="mt-1 text-xs text-red-600">{errors.date}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="evt-time"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Event Time <span className="text-red-500">*</span>
                </label>
                <input
                  id="evt-time"
                  name="time"
                  value={form.time}
                  onChange={handleChange}
                  placeholder="e.g., 10:00 AM"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
                    errors.time
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
                {errors.time && (
                  <p className="mt-1 text-xs text-red-600">{errors.time}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="evt-venue"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Venue <span className="text-red-500">*</span>
                </label>
                <input
                  id="evt-venue"
                  name="venue"
                  value={form.venue}
                  onChange={handleChange}
                  placeholder="e.g., Auditorium Hall A"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
                    errors.venue
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
                {errors.venue && (
                  <p className="mt-1 text-xs text-red-600">{errors.venue}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="evt-organizer"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Organizer <span className="text-red-500">*</span>
                </label>
                <input
                  id="evt-organizer"
                  name="organizer"
                  value={form.organizer}
                  onChange={handleChange}
                  placeholder="e.g., IEEE Student Branch"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 ${
                    errors.organizer
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
                {errors.organizer && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.organizer}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="evt-image"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Event Image URL
              </label>
              <div className="relative">
                <ImageIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="evt-image"
                  name="image"
                  type="url"
                  value={form.image}
                  onChange={handleChange}
                  placeholder="https://images.unsplash.com/..."
                  className={`w-full rounded-xl border py-2.5 pr-16 pl-10 text-sm outline-none transition focus:ring-2 ${
                    errors.image
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-100'
                  }`}
                />
                {form.image && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, image: '' }))
                    }
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    Clear
                  </button>
                )}
              </div>
              {errors.image ? (
                <p className="mt-1 text-xs text-red-600">{errors.image}</p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">
                  Optional. Leave blank to use a category-themed banner.
                </p>
              )}

              {/* Live Cover Image Preview */}
              <div className="mt-3 overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50">
                <div className="flex items-center justify-between border-b border-slate-200/70 px-3 py-1.5 text-[11px] font-medium text-slate-500">
                  <span>Cover Preview</span>
                  <span>{form.image.trim() ? 'Custom Image' : `${form.category} Theme`}</span>
                </div>
                <EventMediaBanner
                  image={form.image}
                  title={form.title || 'Event preview'}
                  category={form.category}
                  className="h-32 w-full"
                  iconSize="h-8 w-8"
                />
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:from-indigo-700 hover:to-violet-700"
            >
              {isEdit ? (
                <>
                  <Save className="h-4 w-4" />
                  Save Changes
                </>
              ) : (
                <>
                  <PlusCircle className="h-4 w-4" />
                  Create Event
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
