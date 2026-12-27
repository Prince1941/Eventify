import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import Toast from '../components/Toast';
import {
  applyAiScheduleSuggestionAdmin,
  getAllEvents,
  suggestAiSchedulesAdmin,
} from '../services/eventService';

export default function AiScheduleOptimizerPage() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(() => ({
    eventId: '',
    eventTitle: '',
    targetDate: new Date().toISOString().slice(0, 10),
    durationMinutes: '120',
    expectedParticipants: '60',
    setupBufferMinutes: '30',
    cleanupBufferMinutes: '30',
    organizerName: '',
    requiredFacilities: '',
  }));
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirmSlot, setConfirmSlot] = useState(null);
  const [explicitChecked, setExplicitChecked] = useState(false);
  const [alsoRescheduleEvent, setAlsoRescheduleEvent] = useState(false);
  const [applying, setApplying] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    getAllEvents()
      .then((list) => setEvents(Array.isArray(list) ? list : []))
      .catch(() => setEvents([]));
  }, []);

  function handleSelectEvent(evId) {
    const ev = events.find((e) => e.id === evId);
    setForm((p) => ({
      ...p,
      eventId: evId,
      eventTitle: ev?.title || p.eventTitle,
      targetDate: ev?.date || p.targetDate,
      expectedParticipants: ev ? String(ev.capacity || 50) : p.expectedParticipants,
      organizerName: ev?.organizer || p.organizerName,
    }));
  }

  async function handleSuggest(e) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const data = await suggestAiSchedulesAdmin({
        eventId: form.eventId || undefined,
        targetDate: form.targetDate,
        durationMinutes: Number(form.durationMinutes),
        expectedParticipants: Number(form.expectedParticipants),
        setupBufferMinutes: Number(form.setupBufferMinutes),
        cleanupBufferMinutes: Number(form.cleanupBufferMinutes),
        organizerName: form.organizerName,
        requiredFacilities: form.requiredFacilities,
      });
      setResult(data);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Optimization Failed',
        message: err.message,
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleApplyConfirmed(e) {
    e.preventDefault();
    if (!confirmSlot || !explicitChecked || applying) return;
    setApplying(true);
    try {
      const booking = await applyAiScheduleSuggestionAdmin({
        confirmApply: true,
        confirmEventScheduleUpdate: Boolean(form.eventId && alsoRescheduleEvent),
        venueId: confirmSlot.venueId,
        eventId: form.eventId || undefined,
        eventTitle: form.eventTitle || 'Scheduled Campus Event',
        date: confirmSlot.date,
        startTime: confirmSlot.startTime,
        endTime: confirmSlot.endTime,
        setupBufferMinutes: confirmSlot.setupBufferMinutes,
        cleanupBufferMinutes: confirmSlot.cleanupBufferMinutes,
        expectedParticipants: Number(form.expectedParticipants),
      });
      setConfirmSlot(null);
      setExplicitChecked(false);
      setToast({
        type: 'success',
        title: 'Confirmed Venue Booking Created',
        message: `Booking ${booking.bookingCode} saved after real-time conflict check.`,
      });
      // Refresh suggestions so newly booked slot is removed
      const refreshed = await suggestAiSchedulesAdmin({
        eventId: form.eventId || undefined,
        targetDate: form.targetDate,
        durationMinutes: Number(form.durationMinutes),
        expectedParticipants: Number(form.expectedParticipants),
        setupBufferMinutes: Number(form.setupBufferMinutes),
        cleanupBufferMinutes: Number(form.cleanupBufferMinutes),
        organizerName: form.organizerName,
        requiredFacilities: form.requiredFacilities,
      });
      setResult(refreshed);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Booking Conflict / Blocked',
        message: err.message,
      });
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
          <CalendarClock className="h-3.5 w-3.5" />
          Human-in-the-Loop Scheduling Assistant
        </div>
        <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
          AI Schedule Optimizer
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Finds conflict-free venues &amp; time slots factoring capacity, setup/cleanup buffers, and organizer availability. Suggestions are never saved until you confirm.
        </p>
      </div>

      {/* Constraints Form */}
      <form
        onSubmit={handleSuggest}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-2 lg:grid-cols-4"
      >
        <select
          value={form.eventId}
          onChange={(e) => handleSelectEvent(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold sm:col-span-2"
        >
          <option value="">Optional: Pre-fill from existing Event</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title} ({ev.date} • Cap {ev.capacity})
            </option>
          ))}
        </select>

        <input
          placeholder="Booking Title (e.g. AI Keynote)"
          value={form.eventTitle}
          onChange={(e) =>
            setForm((p) => ({ ...p, eventTitle: e.target.value }))
          }
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs"
        />

        <input
          type="date"
          required
          value={form.targetDate}
          onChange={(e) =>
            setForm((p) => ({ ...p, targetDate: e.target.value }))
          }
          className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
        />

        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-600">Expected Seats</span>
          <input
            type="number"
            min="1"
            required
            value={form.expectedParticipants}
            onChange={(e) =>
              setForm((p) => ({ ...p, expectedParticipants: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-600">Duration (mins)</span>
          <input
            type="number"
            min="30"
            step="30"
            required
            value={form.durationMinutes}
            onChange={(e) =>
              setForm((p) => ({ ...p, durationMinutes: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-600">
            Setup / Cleanup Buffer (m)
          </span>
          <div className="flex gap-1.5">
            <input
              type="number"
              min="0"
              value={form.setupBufferMinutes}
              onChange={(e) =>
                setForm((p) => ({ ...p, setupBufferMinutes: e.target.value }))
              }
              className="w-1/2 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
              aria-label="Setup buffer minutes"
            />
            <input
              type="number"
              min="0"
              value={form.cleanupBufferMinutes}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  cleanupBufferMinutes: e.target.value,
                }))
              }
              className="w-1/2 rounded-xl border border-slate-300 px-2.5 py-2 text-xs"
              aria-label="Cleanup buffer minutes"
            />
          </div>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-semibold text-slate-600">
            Organizer &amp; Facilities
          </span>
          <input
            placeholder="Organizer / Club name"
            value={form.organizerName}
            onChange={(e) =>
              setForm((p) => ({ ...p, organizerName: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
          />
        </label>

        <div className="flex items-end sm:col-span-2 lg:col-span-4">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Find Optimal Conflict-Free Slots
          </button>
        </div>
      </form>

      {result && (
        <div className="space-y-6">
          <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-800">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Advisory Suggestions Only ({result.engine}) — No venue booking or published event has been modified.
            </span>
          </div>

          {/* Suggested Time Slots */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Suggested Time Slots ({result.suggestedSlots.length})
            </h2>
            {result.suggestedSlots.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No conflict-free slots match these capacity and buffer constraints on {result.targetDate}. Check alternative schedules below.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {result.suggestedSlots.map((slot) => (
                  <div
                    key={slot.slotKey}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200 uppercase">
                            Suggestion Only
                          </span>
                          <h3 className="mt-1.5 flex items-center gap-1.5 text-base font-bold text-slate-900">
                            <Building2 className="h-4 w-4 text-indigo-600" />
                            {slot.venueName} ({slot.building})
                          </h3>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                          Fit {slot.score}%
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-indigo-700">
                        {slot.date} • {slot.startTime} – {slot.endTime} (Cap:{' '}
                        {slot.venueCapacity})
                      </p>
                      <p className="text-xs text-slate-600">{slot.explanation}</p>
                    </div>

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmSlot(slot);
                          setExplicitChecked(false);
                          setAlsoRescheduleEvent(false);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Review &amp; Book Slot
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Conflicting Bookings / Events & Alternative Dates */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                Existing Bookings &amp; Events on {result.targetDate} (
                {result.conflictingEvents.length})
              </h2>
              {result.conflictingEvents.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No existing bookings or events recorded on {result.targetDate}.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {result.conflictingEvents.map((c, idx) => (
                    <div key={idx} className="py-2">
                      <p className="font-semibold text-slate-800">{c.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {c.venueName} • {c.timeWindow} ({c.source.replace('_', ' ')})
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Alternative Schedules (Next 2 Days)
              </h2>
              {result.alternativeSchedules.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No alternative slots required or available.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {result.alternativeSchedules.slice(0, 6).map((alt) => (
                    <div
                      key={alt.slotKey}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <div>
                        <p className="font-semibold text-slate-800">
                          {alt.venueName} ({alt.date})
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {alt.startTime}–{alt.endTime} • Cap {alt.venueCapacity}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmSlot(alt);
                          setExplicitChecked(false);
                        }}
                        className="rounded-lg border border-indigo-200 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50"
                      >
                        Select
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal */}
      {confirmSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleApplyConfirmed}
            className="animate-modal-enter w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Confirm Venue Booking
              </h2>
              <button
                type="button"
                onClick={() => setConfirmSlot(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-700">
              <p>
                <strong>Venue:</strong> {confirmSlot.venueName} (
                {confirmSlot.building})
              </p>
              <p>
                <strong>Slot:</strong> {confirmSlot.date} •{' '}
                {confirmSlot.startTime} – {confirmSlot.endTime}
              </p>
              <p>
                <strong>Buffers:</strong> {confirmSlot.setupBufferMinutes}m setup /{' '}
                {confirmSlot.cleanupBufferMinutes}m cleanup
              </p>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <label className="flex items-start gap-2 font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={explicitChecked}
                  onChange={(e) => setExplicitChecked(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-indigo-600"
                />
                <span>
                  I confirm creating an approved venue booking for this slot (availability will be revalidated on save; existing bookings are never overwritten).
                </span>
              </label>

              {form.eventId && (
                <label className="flex items-start gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={alsoRescheduleEvent}
                    onChange={(e) => setAlsoRescheduleEvent(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600"
                  />
                  <span>
                    Also update the linked event&apos;s date and start time to match this confirmed slot.
                  </span>
                </label>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSlot(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!explicitChecked || applying}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45"
              >
                {applying ? 'Confirming...' : 'Confirm & Create Booking'}
              </button>
            </div>
          </form>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
