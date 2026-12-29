import {
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  MapPin,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import EventMediaBanner from './EventMediaBanner';

const CATEGORY_STYLES = {
  Technical: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100',
  Cultural: 'bg-pink-50 text-pink-700 ring-1 ring-pink-100',
  Workshop: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
  Sports: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  Seminar: 'bg-sky-50 text-sky-700 ring-1 ring-sky-100',
};

const REG_TYPE_LABELS = {
  individual: 'Individual',
  team: 'Team Only',
  both: 'Individual / Team',
};

export default function EventCard({
  event,
  isRegistered = false,
  registrationStatus = '',
  registrationMeta = null,
  onRegisterClick,
  onCancelClick,
  onDelete,
  showCapacityBar = true,
}) {
  const cardRef = useRef(null);
  const [tilt, setTilt] = useState({
    rotateX: 0,
    rotateY: 0,
    glareX: 50,
    glareY: 50,
    active: false,
  });

  const categoryBadge =
    CATEGORY_STYLES[event.category] ||
    'bg-slate-100 text-slate-700 ring-1 ring-slate-200';

  const capacity = Math.max(1, Number(event.capacity) || 1);
  const registered = Number(event.registeredCount) || 0;
  const availableSeats = Math.max(0, capacity - registered);
  const fillPercent = Math.min(100, Math.round((registered / capacity) * 100));
  const isClosed =
    event.status === 'Closed' ||
    event.status === 'Cancelled' ||
    event.status === 'Completed';
  const isFull = availableSeats === 0;
  const regType = event.registrationType || 'individual';
  const minRequiredForRegister =
    regType === 'team' ? Math.max(2, Number(event.minTeamSize) || 2) : 1;
  const insufficientForType =
    !isRegistered && availableSeats < minRequiredForRegister;

  function canTilt() {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
    if (window.matchMedia('(hover: none)').matches) {
      return false;
    }
    return true;
  }

  function handleMouseMove(e) {
    if (!canTilt() || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * 7;
    const rotateX = (0.5 - y) * 6;
    setTilt({
      rotateX,
      rotateY,
      glareX: Math.round(x * 100),
      glareY: Math.round(y * 100),
      active: true,
    });
  }

  function handleMouseLeave() {
    setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 50, active: false });
  }

  return (
    <article
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: tilt.active
          ? `perspective(1000px) rotateX(${tilt.rotateX.toFixed(2)}deg) rotateY(${tilt.rotateY.toFixed(2)}deg) translateY(-4px)`
          : 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)',
        transition: tilt.active
          ? 'transform 120ms ease-out, box-shadow 200ms ease, border-color 200ms ease'
          : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 200ms ease, border-color 200ms ease',
        willChange: 'transform',
      }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs hover:border-indigo-200 hover:shadow-xl"
    >
      {/* Subtle interactive cursor glare */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-200"
        style={{
          opacity: tilt.active ? 1 : 0,
          background: `radial-gradient(380px circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255, 255, 255, 0.24), transparent 60%)`,
        }}
      />
      <Link to={`/events/${event.id}`} className="relative block overflow-hidden">
        <EventMediaBanner
          image={event.image}
          title={event.title}
          category={event.category}
          className="h-40 w-full"
          iconSize="h-10 w-10"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
        <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-xs ${categoryBadge}`}
          >
            {event.category}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 shadow-xs">
            {regType === 'individual' ? (
              <User className="h-3 w-3 text-indigo-600" />
            ) : (
              <Users className="h-3 w-3 text-indigo-600" />
            )}
            {REG_TYPE_LABELS[regType] || 'Individual'}
          </span>
        </div>

        <div className="absolute right-3 bottom-2.5 left-3 flex items-center justify-between text-[11px] font-semibold text-white">
          <span className="truncate">By {event.organizer}</span>
          <span
            className={`rounded-md px-2 py-0.5 backdrop-blur-xs ${
              isFull ? 'bg-red-600/90' : 'bg-slate-900/65'
            }`}
          >
            {isFull ? 'Event Full' : `${availableSeats} seats left`}
          </span>
        </div>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            {isRegistered ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-3 w-3" />
                {registrationStatus
                  ? `Registered (${registrationStatus})`
                  : 'Registered'}
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                {regType === 'team'
                  ? `Team ${event.minTeamSize || 2}–${event.maxTeamSize || 4}`
                  : regType === 'both'
                    ? `Solo or Team ${event.minTeamSize || 2}–${event.maxTeamSize || 4}`
                    : 'Solo Entry'}
              </span>
            )}
            <span className="text-xs font-medium text-slate-500">
              {registered} / {capacity} participants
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

          <div className="mt-4 space-y-1.5 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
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
          </div>

          {registrationMeta && (
            <div className="mt-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 text-[11px] text-slate-600">
              {registrationMeta}
            </div>
          )}

          {showCapacityBar && (
            <div className="mt-4">
              <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                <span>Participant capacity</span>
                <span className="font-semibold text-slate-700">
                  {fillPercent}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isFull
                      ? 'bg-red-500'
                      : fillPercent >= 90
                        ? 'bg-amber-500'
                        : 'bg-indigo-600'
                  }`}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
          <Link
            to={`/events/${event.id}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5 text-slate-500" />
            View Details
          </Link>

          <div className="flex items-center gap-2">
            {isRegistered && onCancelClick ? (
              <button
                type="button"
                onClick={() => onCancelClick(event)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
              >
                Cancel
              </button>
            ) : onRegisterClick ? (
              <button
                type="button"
                disabled={isClosed || isFull || insufficientForType}
                onClick={() => onRegisterClick(event)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 ${
                  isClosed || isFull || insufficientForType
                    ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                    : 'bg-indigo-600 text-white shadow-2xs hover:bg-indigo-700'
                }`}
              >
                {isClosed
                  ? event.status
                  : isFull
                    ? 'Event Full'
                    : insufficientForType
                      ? 'Insufficient Seats'
                      : 'Register'}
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
      </div>
    </article>
  );
}
