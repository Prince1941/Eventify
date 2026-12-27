import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flag,
  Loader2,
  MessageSquare,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import { DEPARTMENT_OPTIONS } from '../data/initialData';
import {
  getAdminFeedback,
  getAllEvents,
  moderateFeedbackAdmin,
} from '../services/eventService';

const STATUS_BADGE = {
  visible: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  flagged: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  hidden: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

export default function AdminFeedbackPage() {
  const [events, setEvents] = useState([]);
  const [data, setData] = useState({
    feedback: [],
    totalCount: 0,
    page: 1,
    totalPages: 1,
    summary: {
      totalCount: 0,
      visibleCount: 0,
      flaggedCount: 0,
      hiddenCount: 0,
      averageRating: 0,
    },
  });
  const [eventFilter, setEventFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [fbRes, eList] = await Promise.all([
        getAdminFeedback({
          eventId: eventFilter,
          department: departmentFilter,
          status: statusFilter,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          page,
          limit: 15,
        }),
        getAllEvents().catch(() => []),
      ]);
      if (fbRes) setData(fbRes);
      setEvents(Array.isArray(eList) ? eList : []);
    } catch (err) {
      setToast({ type: 'error', title: 'Load Error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [eventFilter, departmentFilter, statusFilter, startDate, endDate, page]);

  useEffect(() => {
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleModerate(id, status) {
    try {
      await moderateFeedbackAdmin(id, { status });
      await loadData();
      setToast({
        type: 'info',
        title: `Feedback ${status}`,
        message: `Feedback entry marked as ${status}.`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Moderation Failed', message: err.message });
    }
  }

  const s = data.summary || {};

  return (
    <div className="animate-page-enter space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Feedback &amp; Ratings Moderation
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Inspect verified attendee ratings, filter by event, date, or department, and moderate reviews.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatsCard
          title="Average Rating"
          value={`${s.averageRating || 0} / 5`}
          subtitle="Across visible feedback"
          icon={Star}
          variant="amber"
        />
        <StatsCard
          title="Total Submissions"
          value={s.totalCount || 0}
          subtitle="Verified attendees only"
          icon={MessageSquare}
          variant="indigo"
        />
        <StatsCard
          title="Visible Reviews"
          value={s.visibleCount || 0}
          subtitle="Shown in event summary"
          icon={Eye}
          variant="emerald"
        />
        <StatsCard
          title="Flagged / Hidden"
          value={(s.flaggedCount || 0) + (s.hiddenCount || 0)}
          subtitle="Moderated entries"
          icon={Flag}
          variant="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <select
          value={eventFilter}
          onChange={(e) => {
            setEventFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Events</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>

        <select
          value={departmentFilter}
          onChange={(e) => {
            setDepartmentFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Departments</option>
          {DEPARTMENT_OPTIONS.filter((d) => d !== 'Other').map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Moderation Statuses</option>
          <option value="visible">Visible</option>
          <option value="flagged">Flagged</option>
          <option value="hidden">Hidden</option>
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
          aria-label="Start date"
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
          }}
          aria-label="End date"
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading feedback...
        </div>
      ) : data.feedback.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No feedback entries match your current filters.
        </div>
      ) : (
        <div className="space-y-3">
          {data.feedback.map((fb) => (
            <div
              key={fb.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-start"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    {fb.rating} / 5
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[fb.status] || STATUS_BADGE.visible}`}
                  >
                    {fb.status}
                  </span>
                  <span className="text-xs font-semibold text-indigo-700">
                    {fb.event?.title || 'Event'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-800">
                  {fb.participantName} ({fb.department || 'Department N/A'}{' '}
                  {fb.academicYear ? `• ${fb.academicYear}` : ''})
                </p>
                {fb.comment && (
                  <p className="text-sm text-slate-700">{fb.comment}</p>
                )}
                {fb.suggestions && (
                  <p className="text-xs text-slate-500">
                    <strong>Suggestion:</strong> {fb.suggestions}
                  </p>
                )}
                <p className="text-[11px] text-slate-400">
                  Submitted {new Date(fb.createdAt).toLocaleString()}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap gap-1.5">
                {fb.status !== 'visible' && (
                  <button
                    type="button"
                    onClick={() => handleModerate(fb.id, 'visible')}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Show
                  </button>
                )}
                {fb.status !== 'flagged' && (
                  <button
                    type="button"
                    onClick={() => handleModerate(fb.id, 'flagged')}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Flag
                  </button>
                )}
                {fb.status !== 'hidden' && (
                  <button
                    type="button"
                    onClick={() => handleModerate(fb.id, 'hidden')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Hide
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {data.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Page {data.page} of {data.totalPages} ({data.totalCount} total)
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
