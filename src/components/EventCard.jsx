import { motion } from 'framer-motion';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  MapPin,
  Pencil,
  Trash2,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from './ui/Button';

const CATEGORY_STYLES = {
  Technical: 'bg-indigo-600/90 text-white',
  Cultural: 'bg-violet-600/90 text-white',
  Workshop: 'bg-blue-600/90 text-white',
  Sports: 'bg-emerald-600/90 text-white',
  Seminar: 'bg-slate-800/90 text-white',
  Other: 'bg-teal-600/90 text-white',
};

export default function EventCard({
  event,
  isRegistered = false,
  onRegisterToggle,
  onViewDetails,
  onEdit,
  onDelete,
  registrationInfo = null,
  index = 0,
}) {
  const categoryBadge =
    CATEGORY_STYLES[event.category] || CATEGORY_STYLES.Other;

  const capacity = Math.max(1, Number(event.capacity) || 1);
  const registered = Number(event.registeredCount) || 0;
  const availableSeats = Math.max(0, capacity - registered);
  const fillPercent = Math.min(100, Math.round((registered / capacity) * 100));
  const isClosed =
    event.status === 'Closed' ||
    event.status === 'Cancelled' ||
    event.status === 'Completed';
  const isFull = availableSeats === 0;
  const registrationDisabled = (isFull || isClosed) && !isRegistered;

  let availabilityLabel = 'Open';
  let availabilityBadgeClass =
    'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';

  if (isRegistered) {
    availabilityLabel = registrationInfo?.status || 'Registered';
    availabilityBadgeClass =
      'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200';
  } else if (isClosed) {
    availabilityLabel = event.status;
    availabilityBadgeClass =
      'bg-slate-100 text-slate-700 ring-1 ring-slate-200';
  } else if (isFull) {
    availabilityLabel = 'Full';
    availabilityBadgeClass = 'bg-red-50 text-red-700 ring-1 ring-red-200';
  } else if (availableSeats <= 15) {
    availabilityLabel = 'Filling Fast';
    availabilityBadgeClass =
      'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: index * 0.04, ease: 'easeOut' }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200/80 hover:shadow-lg hover:shadow-indigo-950/5"
    >
      {/* 16:9 High-Quality Cover Image with Hover Zoom */}
      <Link
        to={`/events/${event.id}`}
        className="relative block aspect-video w-full overflow-hidden bg-slate-100"
      >
        <img
          src={event.image}
          alt={event.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent" />

        <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide shadow-xs backdrop-blur-sm ${categoryBadge}`}
          >
            {event.category}
          </span>

          {isRegistered ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs backdrop-blur-sm">
              <CheckCircle2 className="h-3 w-3" />
              {registrationInfo?.status || 'Registered'}
            </span>
          ) : isFull ? (
            <span className="rounded-full bg-red-600/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs backdrop-blur-sm">
              Event Full
            </span>
          ) : null}
        </div>

        <div className="absolute right-3 bottom-2.5 left-3 flex items-center justify-between text-[11px] font-medium text-white/95">
          <span className="truncate drop-shadow-xs">By {event.organizer}</span>
          <span
            className={`shrink-0 rounded-md px-2 py-0.5 backdrop-blur-sm ${
              isClosed
                ? 'bg-slate-700/85 text-white'
                : isFull
                  ? 'bg-red-500/85 text-white'
                  : availableSeats <= 15
                    ? 'bg-amber-500/85 text-white'
                    : 'bg-slate-900/60 text-white'
            }`}
          >
            {isClosed
              ? event.status
              : isFull
                ? '0 seats left'
                : `${availableSeats} seats left`}
          </span>
        </div>
      </Link>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${availabilityBadgeClass}`}
            >
              {availabilityLabel}
            </span>
            <span className="text-[11px] font-medium text-slate-500">
              Capacity: {capacity}
            </span>
          </div>

          <Link
            to={`/events/${event.id}`}
            className="line-clamp-2 block text-base font-semibold leading-snug text-slate-900 transition-colors group-hover:text-indigo-700 hover:underline"
          >
            {event.title}
          </Link>

          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
            {event.description}
          </p>

          <div className="mt-4 space-y-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                {event.date}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-indigo-500" />
                {event.time}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span className="truncate">{event.venue}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              <span className="truncate">{event.organizer}</span>
            </div>
          </div>

          {registrationInfo?.registeredAt && (
            <div className="mt-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-800">
              <span className="font-semibold">Registered on:</span>{' '}
              {registrationInfo.registeredAt}
            </div>
          )}

          {/* Availability & Capacity Bar */}
          <div className="mt-4 rounded-xl bg-slate-50/90 p-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                <Users className="h-3.5 w-3.5 text-indigo-500" />
                {availableSeats} of {capacity} seats available
              </span>
              <span className="font-semibold text-slate-700">{fillPercent}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isFull
                    ? 'bg-red-500'
                    : fillPercent >= 85
                      ? 'bg-amber-500'
                      : 'bg-gradient-to-r from-indigo-600 to-violet-600'
                }`}
                style={{ width: `${fillPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Action Footer */}
        <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
          {onRegisterToggle && (
            <Button
              size="sm"
              variant={isRegistered ? 'dangerOutline' : 'primary'}
              disabled={registrationDisabled}
              onClick={() => onRegisterToggle(event)}
              className="flex-1"
            >
              {isRegistered
                ? 'Cancel Registration'
                : isClosed
                  ? event.status
                  : isFull
                    ? 'Event Full'
                    : 'Register'}
            </Button>
          )}

          {onViewDetails ? (
            <Button
              size="sm"
              variant={onRegisterToggle ? 'outline' : 'secondary'}
              onClick={() => onViewDetails(event)}
              className={!onRegisterToggle && !onEdit && !onDelete ? 'flex-1' : ''}
            >
              <Eye className="h-3.5 w-3.5" />
              View Details
            </Button>
          ) : (
            <Link
              to={`/events/${event.id}`}
              className={!onRegisterToggle && !onEdit && !onDelete ? 'flex-1' : ''}
            >
              <Button
                size="sm"
                variant={onRegisterToggle ? 'outline' : 'secondary'}
                className="w-full"
              >
                <Eye className="h-3.5 w-3.5" />
                View Details
              </Button>
            </Link>
          )}

          {onEdit && (
            <Button
              size="iconSm"
              variant="outline"
              aria-label={`Edit ${event.title}`}
              title="Edit event"
              onClick={() => onEdit(event)}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          )}

          {onDelete && (
            <Button
              size="iconSm"
              variant="dangerOutline"
              aria-label={`Delete ${event.title}`}
              title="Delete event"
              onClick={() => onDelete(event)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
