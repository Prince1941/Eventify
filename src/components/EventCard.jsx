import {
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  MapPin,
  Trash2,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const CATEGORY_STYLES = {
  Technical: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100',
  Cultural: 'bg-pink-50 text-pink-700 ring-1 ring-pink-100',
  Workshop: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
  Sports: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  Seminar: 'bg-sky-50 text-sky-700 ring-1 ring-sky-100',
};

export default function EventCard({
  event,
  isRegistered = false,
  onRegisterToggle,
  onDelete,
  showCapacityBar = true,
}) {
  const categoryBadge =
    CATEGORY_STYLES[event.category] ||
    'bg-slate-100 text-slate-700 ring-1 ring-slate-200';

  const capacity = Math.max(1, Number(event.capacity) || 1);
  const registered = Number(event.registeredCount) || 0;
  const fillPercent = Math.min(100, Math.round((registered / capacity) * 100));
  const isFull = registered >= capacity && !isRegistered;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${categoryBadge}`}
          >
            {event.category}
          </span>

          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            {registered} / {capacity}
          </span>
        </div>

        <Link
          to={`/events/${event.id}`}
          className="block text-base font-semibold text-slate-900 transition-colors group-hover:text-indigo-700 hover:underline"
        >
          {event.title}
        </Link>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
          {event.description}
        </p>

        <div className="mt-4 space-y-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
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

        {showCapacityBar && (
          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
              <span>Seat occupancy</span>
              <span className="font-semibold text-slate-700">{fillPercent}%</span>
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
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <span className="truncate text-xs font-medium text-slate-500">
          By {event.organizer}
        </span>

        <div className="flex items-center gap-2">
          <Link
            to={`/events/${event.id}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5 text-slate-500" />
            View Details
          </Link>

          {onRegisterToggle ? (
            <button
              type="button"
              disabled={isFull}
              onClick={() => onRegisterToggle(event.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 ${
                isRegistered
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : isFull
                    ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                    : 'bg-indigo-600 text-white shadow-2xs hover:bg-indigo-700'
              }`}
            >
              {isRegistered && <CheckCircle2 className="h-3.5 w-3.5" />}
              {isRegistered ? 'Registered (Cancel)' : isFull ? 'Event Full' : 'Register Now'}
            </button>
          ) : onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(event.id)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
              {event.status || 'Upcoming'}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
