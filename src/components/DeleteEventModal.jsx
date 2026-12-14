import { AlertTriangle, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getEventRegistrationSummary } from '../services/eventService';
import EventMediaBanner from './EventMediaBanner';

export default function DeleteEventModal({ event, onClose, onConfirm }) {
  if (!event) return null;

  const { totalCount } = getEventRegistrationSummary(event.id);
  const hasRegistrations = totalCount > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-event-modal-title"
    >
      <div className="animate-modal-enter w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                hasRegistrations
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-red-100 text-red-700'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="delete-event-modal-title"
                className="text-base font-bold text-slate-900"
              >
                {hasRegistrations ? 'Deletion Blocked' : 'Delete Event'}
              </h2>
              <p className="text-xs text-slate-500">
                {hasRegistrations
                  ? 'Active student registrations detected'
                  : 'Confirm permanent removal'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close delete modal"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/90 bg-slate-50/80 p-3">
            <EventMediaBanner
              image={event.image}
              title={event.title}
              category={event.category}
              className="h-12 w-16 shrink-0 rounded-lg"
              iconSize="h-5 w-5"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {event.title}
              </p>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {event.date} • {event.venue}
              </p>
            </div>
          </div>

          {hasRegistrations ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              <p className="font-semibold">
                Cannot delete this event while {totalCount} registration(s)
                exist.
              </p>
              <p className="mt-1 text-amber-800">
                To keep registration records consistent, please remove or
                reassign student registrations before deleting this event.
              </p>
              <Link
                to="/admin/registrations"
                onClick={onClose}
                className="mt-2.5 inline-block font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
              >
                Go to Manage Registrations →
              </Link>
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              Are you sure you want to delete this event? This action will
              permanently remove it from the portal and{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-xs font-semibold">
                localStorage
              </code>
              .
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            {hasRegistrations ? 'Close' : 'Cancel'}
          </button>

          {!hasRegistrations && (
            <button
              type="button"
              onClick={() => onConfirm(event.id)}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-red-700"
            >
              <Trash2 className="h-4 w-4" />
              Delete Event
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
