import {
  Building2,
  Calendar,
  Clock,
  Hash,
  MapPin,
  Pencil,
  Users,
  X,
} from 'lucide-react';
import EventMediaBanner, { CATEGORY_STYLES } from './EventMediaBanner';

function formatCreatedAt(value) {
  if (!value) return 'N/A';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function EventDetailsModal({
  event,
  onClose,
  onEdit,
}) {
  if (!event) return null;

  const style = CATEGORY_STYLES[event.category] || CATEGORY_STYLES.Technical;
  const capacity = Math.max(1, Number(event.capacity) || 1);
  const registered = Number(event.registeredCount) || 0;
  const fillPercent = Math.min(100, Math.round((registered / capacity) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-details-modal-title"
    >
      <div className="animate-modal-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl">
        <div className="relative">
          <EventMediaBanner
            image={event.image}
            title={event.title}
            category={event.category}
            className="h-48 w-full"
            iconSize="h-12 w-12"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event details"
            className="absolute top-3 right-3 rounded-full bg-white/90 p-2 text-slate-700 shadow-sm backdrop-blur-xs transition-colors hover:bg-white"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-4 flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold shadow-xs ${style.badge}`}
            >
              {event.category}
            </span>
            <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-slate-700 shadow-xs backdrop-blur-xs">
              {event.status || 'Upcoming'}
            </span>
          </div>
        </div>

        <div className="overflow-y-auto p-6">
          <h2
            id="event-details-modal-title"
            className="text-xl font-bold text-slate-900"
          >
            {event.title}
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {event.description}
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <Calendar className="h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p className="text-[11px] font-medium text-slate-400 uppercase">
                  Date
                </p>
                <p className="text-sm font-semibold text-slate-800">
                  {event.date}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <Clock className="h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p className="text-[11px] font-medium text-slate-400 uppercase">
                  Time
                </p>
                <p className="text-sm font-semibold text-slate-800">
                  {event.time}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <MapPin className="h-4 w-4 shrink-0 text-indigo-600" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-400 uppercase">
                  Venue
                </p>
                <p className="truncate text-sm font-semibold text-slate-800">
                  {event.venue}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
              <Building2 className="h-4 w-4 shrink-0 text-indigo-600" />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-400 uppercase">
                  Organizer
                </p>
                <p className="truncate text-sm font-semibold text-slate-800">
                  {event.organizer}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200/80 bg-white p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Users className="h-4 w-4 text-indigo-600" />
                Registration Occupancy
              </span>
              <span className="font-semibold text-slate-800">
                {registered} / {capacity} ({fillPercent}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  fillPercent >= 90 ? 'bg-amber-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${fillPercent}%` }}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Hash className="h-3.5 w-3.5" />
              ID: {event.id}
            </span>
            <span>Created: {formatCreatedAt(event.createdAt)}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            Close
          </button>
          {onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(event);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
            >
              <Pencil className="h-4 w-4" />
              Edit Event
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
