import {
  AlertCircle,
  BarChart3,
  Loader2,
  MessageSquare,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CATEGORY_STYLES } from '../components/EventMediaBanner';
import StatsCard from '../components/StatsCard';
import Toast from '../components/Toast';
import { getAiFeedbackInsights, getAllEvents } from '../services/eventService';

const EVENT_CATEGORIES = Object.keys(CATEGORY_STYLES);

export default function AiFeedbackInsightsPage() {
  const [events, setEvents] = useState([]);
  const [insights, setInsights] = useState(null);
  const [eventFilter, setEventFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {
      const [res, evList] = await Promise.all([
        getAiFeedbackInsights({
          eventId: eventFilter,
          category: categoryFilter,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        getAllEvents().catch(() => []),
      ]);
      setInsights(res);
      setEvents(Array.isArray(evList) ? evList : []);
    } catch (err) {
      setToast({ type: 'error', title: 'Analysis Failed', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [eventFilter, categoryFilter, startDate, endDate]);

  useEffect(() => {
    const id = setTimeout(loadInsights, 0);
    return () => clearTimeout(id);
  }, [loadInsights]);

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <Sparkles className="h-3.5 w-3.5" />
            Anonymized Sentiment &amp; Topic Analytics
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            AI Feedback Insights
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Synthesizes verified attendee ratings without exposing student identities or inventing percentages.
          </p>
        </div>

        <Link
          to="/admin/feedback"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <MessageSquare className="h-4 w-4" />
          Review Raw Feedback Records
        </Link>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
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
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        >
          <option value="All">All Categories</option>
          {EVENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
          aria-label="Start date"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
          aria-label="End date"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Analyzing feedback responses...
        </div>
      ) : !insights ? null : (
        <>
          {insights.sampleWarning && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{insights.sampleWarning}</span>
            </div>
          )}

          {insights.executiveSummary && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs font-medium text-indigo-900">
              <strong>AI Summary:</strong> {insights.executiveSummary}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <StatsCard
              title="Responses Analyzed"
              value={insights.analyzedCount}
              subtitle={`Sample status: ${insights.sampleSizeStatus}`}
              icon={MessageSquare}
              variant="indigo"
            />
            <StatsCard
              title="Average Rating"
              value={insights.analyzedCount > 0 ? `${insights.averageRating} / 5` : 'N/A'}
              subtitle="Verified visible feedback"
              icon={Star}
              variant="amber"
            />
            <StatsCard
              title="Overall Satisfaction"
              value={insights.overallSatisfaction.replace('_', ' ')}
              subtitle={`Engine: ${insights.engine}`}
              icon={BarChart3}
              variant="emerald"
            />
            <StatsCard
              title="Positive Sentiment"
              value={
                insights.sentimentSummary?.positivePercent !== null
                  ? `${insights.sentimentSummary.positivePercent}%`
                  : 'N/A'
              }
              subtitle={`${insights.sentimentSummary?.positiveCount || 0} rating >= 4★`}
              icon={ThumbsUp}
              variant="emerald"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Rating Distribution Chart */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-4 text-base font-bold text-slate-900">
                Rating Distribution ({insights.analyzedCount} responses)
              </h2>
              {insights.analyzedCount === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No verified feedback responses to chart.
                </p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={insights.ratingDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="rating" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Themes & Suggestions */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Positive &amp; Negative Themes
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {insights.positiveThemes.map((t) => (
                    <span
                      key={`pos-${t.theme}`}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
                    >
                      <ThumbsUp className="h-3 w-3" />
                      {t.theme}
                      {t.mentions !== null ? ` (${t.mentions})` : ''}
                    </span>
                  ))}
                  {insights.negativeThemes.map((t) => (
                    <span
                      key={`neg-${t.theme}`}
                      className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700"
                    >
                      <ThumbsDown className="h-3 w-3" />
                      {t.theme}
                      {t.mentions !== null ? ` (${t.mentions})` : ''}
                    </span>
                  ))}
                  {insights.positiveThemes.length === 0 &&
                    insights.negativeThemes.length === 0 && (
                      <span className="text-xs text-slate-500">
                        No dominant themes extracted yet.
                      </span>
                    )}
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase">
                  Frequently Reported Complaints
                </h3>
                {insights.commonComplaints.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-500">
                    No recurring low-rating complaints reported.
                  </p>
                ) : (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600">
                    {insights.commonComplaints.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border-t border-slate-100 pt-3">
                <h3 className="text-xs font-bold text-slate-700 uppercase">
                  Attendee Suggestions
                </h3>
                {insights.suggestions.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-500">
                    No written suggestions provided yet.
                  </p>
                ) : (
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600">
                    {insights.suggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Event Comparisons & Department Trends */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                Event Comparisons
              </h2>
              {insights.eventComparisons.length === 0 ? (
                <p className="text-xs text-slate-500">No events to compare.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {insights.eventComparisons.map((ec) => (
                    <div
                      key={ec.eventId}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{ec.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {ec.category} • {ec.responsesCount} review(s)
                        </p>
                      </div>
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-800">
                        {ec.averageRating} ★ ({ec.positiveRatePercent}% pos)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-base font-bold text-slate-900">
                Department-Wise Trends
              </h2>
              {insights.departmentTrends.length === 0 ? (
                <p className="text-xs text-slate-500">No department data available.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {insights.departmentTrends.map((dt) => (
                    <div
                      key={dt.department}
                      className="flex items-center justify-between py-2.5"
                    >
                      <span className="font-semibold text-slate-800">
                        {dt.department}
                      </span>
                      <span className="text-slate-600">
                        {dt.averageRating} ★ ({dt.responsesCount} response(s))
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
