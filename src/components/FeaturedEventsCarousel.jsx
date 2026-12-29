import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import EventMediaBanner from './EventMediaBanner';

/**
 * Interactive 3D-perspective carousel for featured campus events.
 * Supports mouse buttons, keyboard ArrowLeft/ArrowRight navigation,
 * touch swipe gestures, and prefers-reduced-motion fallbacks.
 */
export default function FeaturedEventsCarousel({
  events = [],
  registrationsByEventId = null,
  onRegisterClick,
  userRole = 'student',
}) {
  const shouldReduceMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const touchStartXRef = useRef(null);

  const featuredList = useMemo(() => {
    const active = events.filter(
      (evt) =>
        evt &&
        evt.status !== 'Cancelled' &&
        evt.status !== 'Completed'
    );
    const pool = active.length > 0 ? active : events;
    return pool.slice(0, 6);
  }, [events]);

  if (featuredList.length === 0) return null;

  const safeIndex = ((activeIndex % featuredList.length) + featuredList.length) % featuredList.length;
  const current = featuredList[safeIndex];
  const prevIndex = (safeIndex - 1 + featuredList.length) % featuredList.length;
  const nextIndex = (safeIndex + 1) % featuredList.length;
  const prevEvent = featuredList.length > 1 ? featuredList[prevIndex] : null;
  const nextEvent = featuredList.length > 2 ? featuredList[nextIndex] : null;

  function goTo(nextIdx, dir) {
    setDirection(dir);
    setActiveIndex(
      ((nextIdx % featuredList.length) + featuredList.length) %
        featuredList.length
    );
  }

  function handlePrev() {
    goTo(safeIndex - 1, -1);
  }

  function handleNext() {
    goTo(safeIndex + 1, 1);
  }

  function handleKeyDown(e) {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    }
  }

  function handleTouchStart(e) {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  }

  function handleTouchEnd(e) {
    if (touchStartXRef.current === null || featuredList.length < 2) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const deltaX = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(deltaX) >= 45) {
      if (deltaX < 0) handleNext();
      else handlePrev();
    }
  }

  const reg = registrationsByEventId?.get(current.id);
  const isRegistered = Boolean(reg);
  const capacity = Math.max(1, Number(current.capacity) || 1);
  const registered = Number(current.registeredCount) || 0;
  const availableSeats = Math.max(0, capacity - registered);
  const isFull = availableSeats === 0;
  const isClosed =
    current.status === 'Closed' ||
    current.status === 'Cancelled' ||
    current.status === 'Completed';

  return (
    <section
      aria-label="Featured Campus Events Carousel"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative overflow-hidden rounded-3xl border border-indigo-100/90 bg-gradient-to-br from-white via-indigo-50/45 to-violet-50/60 p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Featured Campus Spotlight
            </h2>
            <p className="text-xs text-slate-500">
              Use arrows, keyboard keys, or swipe to browse highlighted events
            </p>
          </div>
        </div>

        {featuredList.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-slate-500 tabular-nums">
              {safeIndex + 1} / {featuredList.length}
            </span>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous featured event"
              className="btn-interactive inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-indigo-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next featured event"
              className="btn-interactive inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-indigo-700"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* 3D Perspective Stage */}
      <div className="perspective-1000 relative grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
        {/* Left recessed preview card (desktop depth cue) */}
        {prevEvent && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label={`Preview ${prevEvent.title}`}
            className="hidden text-left transition-all duration-300 hover:opacity-95 lg:col-span-2 lg:block"
            style={{
              transform: shouldReduceMotion
                ? 'none'
                : 'perspective(900px) rotateY(14deg) scale(0.92)',
              opacity: 0.72,
            }}
          >
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 p-3 shadow-xs backdrop-blur-xs">
              <EventMediaBanner
                image={prevEvent.image}
                title={prevEvent.title}
                category={prevEvent.category}
                className="h-24 w-full rounded-xl"
                iconSize="h-6 w-6"
              />
              <p className="mt-2 truncate text-xs font-bold text-slate-800">
                {prevEvent.title}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {prevEvent.date}
              </p>
            </div>
          </button>
        )}

        {/* Active Center Featured Slide */}
        <div
          className={
            prevEvent && nextEvent
              ? 'lg:col-span-8'
              : prevEvent
                ? 'lg:col-span-10'
                : 'lg:col-span-12'
          }
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.article
              key={current.id}
              initial={
                shouldReduceMotion
                  ? false
                  : {
                      opacity: 0,
                      x: direction > 0 ? 36 : -36,
                      rotateY: direction > 0 ? -6 : 6,
                    }
              }
              animate={{ opacity: 1, x: 0, rotateY: 0 }}
              exit={
                shouldReduceMotion
                  ? undefined
                  : {
                      opacity: 0,
                      x: direction > 0 ? -36 : 36,
                      rotateY: direction > 0 ? 6 : -6,
                    }
              }
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 overflow-hidden rounded-2xl border border-indigo-200/80 bg-white shadow-lg sm:grid-cols-5"
            >
              <Link
                to={`/events/${current.id}`}
                className="group relative block overflow-hidden sm:col-span-2"
              >
                <EventMediaBanner
                  image={current.image}
                  title={current.title}
                  category={current.category}
                  className="h-48 w-full sm:h-full sm:min-h-[220px]"
                  iconSize="h-10 w-10"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                <span className="absolute top-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 shadow-xs">
                  {current.category}
                </span>
                <span
                  className={`absolute bottom-3 left-3 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs ${
                    isFull ? 'bg-red-600/90' : 'bg-slate-900/75'
                  }`}
                >
                  {isFull ? 'Event Full' : `${availableSeats} seats left`}
                </span>
              </Link>

              <div className="flex flex-col justify-between p-5 sm:col-span-3">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider text-indigo-600 uppercase">
                      By {current.organizer}
                    </span>
                    {isRegistered && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <CheckCircle2 className="h-3 w-3" />
                        Registered ({reg?.status || 'active'})
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/events/${current.id}`}
                    className="mt-1.5 block text-lg font-bold text-slate-900 transition-colors hover:text-indigo-700 hover:underline sm:text-xl"
                  >
                    {current.title}
                  </Link>

                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                    {current.description}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      {current.date}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-indigo-500" />
                      {current.time}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                      {current.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-indigo-500" />
                      {registered} / {capacity} registered
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                  <Link
                    to={`/events/${current.id}`}
                    className="btn-interactive inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    View Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>

                  {userRole === 'student' &&
                    !isRegistered &&
                    onRegisterClick && (
                      <button
                        type="button"
                        disabled={isClosed || isFull}
                        onClick={() => onRegisterClick(current)}
                        className={`btn-interactive rounded-xl px-4 py-2 text-xs font-semibold ${
                          isClosed || isFull
                            ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                            : 'bg-indigo-600 text-white hover:bg-indigo-700'
                        }`}
                      >
                        {isClosed
                          ? current.status
                          : isFull
                            ? 'Event Full'
                            : 'Quick Register'}
                      </button>
                    )}
                </div>
              </div>
            </motion.article>
          </AnimatePresence>
        </div>

        {/* Right recessed preview card (desktop depth cue) */}
        {nextEvent && (
          <button
            type="button"
            onClick={handleNext}
            aria-label={`Preview ${nextEvent.title}`}
            className="hidden text-left transition-all duration-300 hover:opacity-95 lg:col-span-2 lg:block"
            style={{
              transform: shouldReduceMotion
                ? 'none'
                : 'perspective(900px) rotateY(-14deg) scale(0.92)',
              opacity: 0.72,
            }}
          >
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 p-3 shadow-xs backdrop-blur-xs">
              <EventMediaBanner
                image={nextEvent.image}
                title={nextEvent.title}
                category={nextEvent.category}
                className="h-24 w-full rounded-xl"
                iconSize="h-6 w-6"
              />
              <p className="mt-2 truncate text-xs font-bold text-slate-800">
                {nextEvent.title}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {nextEvent.date}
              </p>
            </div>
          </button>
        )}
      </div>

      {/* Pagination indicator dots */}
      {featuredList.length > 1 && (
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {featuredList.map((evt, idx) => (
            <button
              key={evt.id}
              type="button"
              onClick={() => goTo(idx, idx > safeIndex ? 1 : -1)}
              aria-label={`Show featured event ${idx + 1}: ${evt.title}`}
              className={`h-2 rounded-full transition-all duration-200 ${
                idx === safeIndex
                  ? 'w-6 bg-indigo-600'
                  : 'w-2 bg-slate-300 hover:bg-indigo-300'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
