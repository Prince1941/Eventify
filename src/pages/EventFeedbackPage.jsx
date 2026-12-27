import {
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
  Star,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Toast from '../components/Toast';
import {
  getMyEligibleFeedbackEvents,
  submitEventFeedback,
} from '../services/eventService';

export default function EventFeedbackPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [submittingId, setSubmittingId] = useState('');
  const [toast, setToast] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const list = await getMyEligibleFeedbackEvents();
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      setToast({ type: 'error', title: 'Load Failed', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadData, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  function getDraft(evtId) {
    return drafts[evtId] || { rating: 5, comment: '', suggestions: '' };
  }

  function setDraftField(evtId, field, value) {
    setDrafts((prev) => ({
      ...prev,
      [evtId]: { ...getDraft(evtId), [field]: value },
    }));
  }

  async function handleSubmit(e, evtId, evtTitle) {
    e.preventDefault();
    if (submittingId) return;
    setSubmittingId(evtId);
    try {
      const draft = getDraft(evtId);
      await submitEventFeedback(evtId, draft);
      await loadData();
      setToast({
        type: 'success',
        title: 'Feedback Submitted',
        message: `Thank you for rating "${evtTitle}".`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Submission Failed',
        message: err.message,
      });
    } finally {
      setSubmittingId('');
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Event Feedback &amp; Ratings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Share your verified attendee rating (1–5 stars) and suggestions for events you attended.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Checking attended events eligible for feedback...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <MessageSquare className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            No Attended Events Eligible Yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Feedback is restricted to verified attendees checked in at the event.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {items.map((item) => {
            const evt = item.event;
            const submitted = item.feedback;
            const draft = getDraft(evt.id);

            return (
              <div
                key={evt.id}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {evt.category}
                    </span>
                    <h2 className="mt-2 text-base font-bold text-slate-900">
                      {evt.title}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {evt.date} • {evt.venue}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    Verified Attendee
                  </span>
                </div>

                {submitted ? (
                  <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                    <div className="flex items-center gap-1 text-amber-500">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-4 w-4 ${
                            n <= submitted.rating
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                      <span className="ml-2 font-bold text-slate-800">
                        {submitted.rating} / 5 Submitted
                      </span>
                    </div>
                    {submitted.comment && (
                      <p className="text-slate-700">
                        <strong>Comment:</strong> {submitted.comment}
                      </p>
                    )}
                    {submitted.suggestions && (
                      <p className="text-slate-600">
                        <strong>Suggestions:</strong> {submitted.suggestions}
                      </p>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => handleSubmit(e, evt.id, evt.title)}
                    className="mt-4 space-y-3"
                  >
                    <div>
                      <p className="mb-1.5 text-xs font-semibold text-slate-700">
                        Your Rating
                      </p>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setDraftField(evt.id, 'rating', n)}
                            aria-label={`Rate ${n} stars`}
                            className="rounded-lg p-1 transition hover:scale-110"
                          >
                            <Star
                              className={`h-6 w-6 ${
                                n <= draft.rating
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="ml-2 text-xs font-semibold text-slate-600">
                          {draft.rating} / 5
                        </span>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={draft.comment}
                      onChange={(e) =>
                        setDraftField(evt.id, 'comment', e.target.value)
                      }
                      placeholder="What did you enjoy about the session or event?"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                    />
                    <textarea
                      rows={2}
                      value={draft.suggestions}
                      onChange={(e) =>
                        setDraftField(evt.id, 'suggestions', e.target.value)
                      }
                      placeholder="Any suggestions for future events? (optional)"
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                    />

                    <button
                      type="submit"
                      disabled={submittingId === evt.id}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {submittingId === evt.id ? 'Submitting...' : 'Submit Feedback'}
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
