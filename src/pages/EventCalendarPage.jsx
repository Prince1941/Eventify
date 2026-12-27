import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Loader2,
  MapPin,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Toast from '../components/Toast';
import {
  EVENT_CATEGORIES,
  downloadEventIcs,
  downloadMyCalendarIcs,
  getMyCalendar,
} from '../services/eventService';

const STATUS_BADGE = {
  approved: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  pending: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  waitlist_offered: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
  waitlist_waiting: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',
  saved: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  cancelled: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200',
  rejected: 'bg-red-50 text-red-700 ring-1 ring-red-200',
};

function toIsoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function EventCalendarPage() {
  const [viewMode, setViewMode] = useState('month');
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [includeWishlist, setIncludeWishlist] = useState(false);

  const [calendarData, setCalendarData] = useState({
    items: [],
    conflictCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getMyCalendar({
        category: categoryFilter,
        status: statusFilter,
        includeWishlist: String(includeWishlist),
      });
      setCalendarData(data || { items: [], conflictCount: 0 });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Calendar Load Error',
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, statusFilter, includeWishlist]);

  useEffect(() => {
    const id = setTimeout(loadCalendar, 0);
    return () => clearTimeout(id);
  }, [loadCalendar]);

  const itemsByDate = useMemo(() => {
    const map = new Map();
    for (const item of calendarData.items || []) {
      const key = item.event?.date;
      if (!key) continue;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    }
    return map;
  }, [calendarData.items]);

  const monthDays = useMemo(() => {
    const year = anchorDate.getFullYear();
    const month = anchorDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const gridStart = new Date(year, month, 1 - startOffset);
    const cells = [];
    for (let i = 0; i < 42; i += 1) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      cells.push({
        date: d,
        iso: toIsoDate(d),
        inCurrentMonth: d.getMonth() === month,
      });
    }
    return cells;
  }, [anchorDate]);

  const weekDays = useMemo(() => {
    const start = new Date(anchorDate);
    start.setDate(anchorDate.getDate() - anchorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return {
        date: d,
        iso: toIsoDate(d),
      };
    });
  }, [anchorDate]);

  function shiftPeriod(delta) {
    setAnchorDate((prev) => {
      const next = new Date(prev);
      if (viewMode === 'week') {
        next.setDate(prev.getDate() + delta * 7);
      } else {
        next.setMonth(prev.getMonth() + delta);
      }
      return next;
    });
  }

  async function handleExportFullIcs() {
    try {
      await downloadMyCalendarIcs({
        category: categoryFilter,
        status: statusFilter,
        includeWishlist: String(includeWishlist),
      });
      setToast({
        type: 'success',
        title: 'Calendar Exported (.ics)',
        message: 'Compatible with Google Calendar and Apple Calendar.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Export Failed', message: err.message });
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Personal Event Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track registered &amp; upcoming events, spot schedule overlaps, and export ICS calendar feeds.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportFullIcs}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Download className="h-4 w-4" />
          Download All (.ics)
        </button>
      </div>

      {calendarData.conflictCount > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">
              Schedule Conflict Warning ({calendarData.conflictCount} overlapping event(s))
            </p>
            <p className="mt-0.5 text-xs text-amber-800">
              Events highlighted in amber overlap in date and time on your calendar.
            </p>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {['month', 'week', 'agenda'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                viewMode === mode
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {mode} View
            </button>
          ))}
          {viewMode !== 'agenda' && (
            <div className="ml-1 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftPeriod(-1)}
                className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50"
                aria-label="Previous period"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[130px] text-center text-xs font-bold text-slate-800">
                {anchorDate.toLocaleDateString(undefined, {
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <button
                type="button"
                onClick={() => shiftPeriod(1)}
                className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50"
                aria-label="Next period"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="All">All Categories</option>
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="All">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="waitlist_offered">Waitlist Offer</option>
            <option value="waitlist_waiting">Waitlist Waiting</option>
          </select>
          <label className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={includeWishlist}
              onChange={(e) => setIncludeWishlist(e.target.checked)}
            />
            Show Wishlist
          </label>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading personal calendar...
        </div>
      ) : viewMode === 'month' ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-[11px] font-bold text-slate-500 uppercase">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {monthDays.map((cell) => {
              const dayItems = itemsByDate.get(cell.iso) || [];
              return (
                <div
                  key={cell.iso}
                  className={`min-h-[96px] p-1.5 sm:min-h-[115px] sm:p-2 ${
                    cell.inCurrentMonth ? 'bg-white' : 'bg-slate-50/70'
                  }`}
                >
                  <p
                    className={`text-[11px] font-bold ${
                      cell.inCurrentMonth ? 'text-slate-800' : 'text-slate-400'
                    }`}
                  >
                    {cell.date.getDate()}
                  </p>
                  <div className="mt-1 space-y-1">
                    {dayItems.map((item) => (
                      <Link
                        key={item.event.id}
                        to={`/events/${item.event.id}`}
                        className={`block truncate rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition ${
                          item.hasConflict
                            ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                            : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                        }`}
                        title={`${item.event.title} (${item.event.time})`}
                      >
                        {item.hasConflict ? '⚠ ' : ''}
                        {item.event.title}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </div>
      ) : viewMode === 'week' ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {weekDays.map((day) => {
            const dayItems = itemsByDate.get(day.iso) || [];
            return (
              <div
                key={day.iso}
                className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
              >
                <p className="border-b border-slate-100 pb-2 text-xs font-bold text-slate-800">
                  {day.date.toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
                {dayItems.length === 0 ? (
                  <p className="mt-3 text-[11px] text-slate-400">Free day</p>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {dayItems.map((item) => (
                      <Link
                        key={item.event.id}
                        to={`/events/${item.event.id}`}
                        className={`block rounded-xl border p-2 text-xs ${
                          item.hasConflict
                            ? 'border-amber-300 bg-amber-50 text-amber-900'
                            : 'border-indigo-100 bg-indigo-50/70 text-slate-900'
                        }`}
                      >
                        <p className="font-bold">{item.event.title}</p>
                        <p className="mt-0.5 text-[10px] text-slate-600">
                          {item.event.time} • {item.event.venue}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : calendarData.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CalendarDays className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-semibold text-slate-700">
            No scheduled events match your filters.
          </p>
          <Link
            to="/events"
            className="mt-4 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Browse Campus Events
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {calendarData.items.map((item) => (
            <div
              key={item.event.id}
              className={`flex flex-col justify-between gap-4 rounded-2xl border bg-white p-5 shadow-xs sm:flex-row sm:items-center ${
                item.hasConflict ? 'border-amber-300' : 'border-slate-200'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      STATUS_BADGE[item.registrationStatus] ||
                      STATUS_BADGE.pending
                    }`}
                  >
                    {item.registrationStatus.replace('_', ' ')}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                    {item.event.category}
                  </span>
                  {item.hasConflict && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      <AlertTriangle className="h-3 w-3" />
                      Overlaps with{' '}
                      {item.conflictsWith.map((c) => c.title).join(', ')}
                    </span>
                  )}
                </div>

                <Link
                  to={`/events/${item.event.id}`}
                  className="block text-base font-bold text-slate-900 hover:text-indigo-700 hover:underline"
                >
                  {item.event.title}
                </Link>
                <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                    {item.event.date}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-indigo-500" />
                    {item.event.time}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                    {item.event.venue}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  downloadEventIcs(
                    item.event.id,
                    item.event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')
                  )
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-indigo-600" />
                Add to Calendar (.ics)
              </button>
            </div>
          ))}
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
