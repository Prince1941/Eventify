import {
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Megaphone,
  Pin,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Toast from '../components/Toast';
import {
  getAllEvents,
  getAnnouncements,
  markAnnouncementRead,
} from '../services/eventService';

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [events, setEvents] = useState([]);
  const [eventFilter, setEventFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, eList] = await Promise.all([
        getAnnouncements({ eventId: eventFilter, page, limit: 10 }),
        getAllEvents().catch(() => []),
      ]);
      setAnnouncements(aRes.announcements || []);
      setTotalPages(aRes.totalPages || 1);
      setEvents(Array.isArray(eList) ? eList : []);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Load Error',
        message: err.message || 'Unable to load announcements.',
      });
    } finally {
      setLoading(false);
    }
  }, [eventFilter, page]);

  useEffect(() => {
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleMarkRead(item) {
    if (item.isRead) return;
    try {
      await markAnnouncementRead(item.id);
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, isRead: true } : a))
      );
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Campus &amp; Event Announcements
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Official broadcasts, schedule updates, and pinned notices for your events and department.
          </p>
        </div>

        <select
          value={eventFilter}
          onChange={(e) => {
            setEventFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter announcements by event"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-indigo-500"
        >
          <option value="All">All Events &amp; Campus-Wide</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading announcements...
        </div>
      ) : announcements.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Megaphone className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No Announcements Available
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Updates from event organizers and campus administrators will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((item) => (
            <article
              key={item.id}
              className={`overflow-hidden rounded-2xl border bg-white p-5 shadow-xs transition ${
                item.isPinned
                  ? 'border-indigo-300 ring-1 ring-indigo-100'
                  : item.isRead
                    ? 'border-slate-200'
                    : 'border-indigo-200 bg-indigo-50/20'
              }`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.isPinned && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        <Pin className="h-3 w-3" />
                        Pinned
                      </span>
                    )}
                    {item.isImportant && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                        <BellRing className="h-3 w-3" />
                        Important
                      </span>
                    )}
                    {item.event?.title && (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {item.event.title}
                      </span>
                    )}
                    {!item.isRead && (
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                        Unread
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    {item.title}
                  </h2>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {item.content}
                  </p>

                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="mt-3 max-h-60 rounded-xl border border-slate-200 object-cover"
                    />
                  )}

                  {item.attachments?.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {item.attachments.map((att, idx) => (
                        <a
                          key={`${att.url}-${idx}`}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          {att.name || 'Attachment'}
                        </a>
                      ))}
                    </div>
                  )}

                  <p className="text-[11px] text-slate-400">
                    Published{' '}
                    {item.publishedAt
                      ? new Date(item.publishedAt).toLocaleString()
                      : new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>

                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(item)}
                    className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Mark as Read
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Page {page} of {totalPages}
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
              disabled={page >= totalPages}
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
