import {
  Bell,
  BellOff,
  Calendar,
  Compass,
  Eye,
  Heart,
  Loader2,
  MapPin,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EventMediaBanner from '../components/EventMediaBanner';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  getMyWishlist,
  removeEventFromWishlist,
  updateWishlistReminderPrefs,
} from '../services/eventService';

export default function WishlistPage() {
  const { refreshProfile } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  const loadWishlist = useCallback(async () => {
    try {
      const list = await getMyWishlist();
      setItems(Array.isArray(list) ? list : []);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Load Failed',
        message: err.message || 'Could not load saved events.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadWishlist, 0);
    return () => clearTimeout(id);
  }, [loadWishlist]);

  async function handleRemove(eventId, title) {
    try {
      await removeEventFromWishlist(eventId);
      setItems((prev) => prev.filter((i) => i.eventId !== eventId));
      await refreshProfile();
      setToast({
        type: 'info',
        title: 'Removed from Wishlist',
        message: `"${title}" was removed from your saved events.`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    }
  }

  async function handleToggleReminder(item) {
    const next = !item.deadlineReminderEnabled;
    try {
      await updateWishlistReminderPrefs(item.eventId, {
        deadlineReminderEnabled: next,
      });
      setItems((prev) =>
        prev.map((w) =>
          w.id === item.id ? { ...w, deadlineReminderEnabled: next } : w
        )
      );
      setToast({
        type: 'success',
        title: next ? 'Deadline Reminder Enabled' : 'Deadline Reminder Muted',
        message: next
          ? `You will be reminded ${item.notifyBeforeDeadlineHours}h before registration closes.`
          : 'Pre-deadline reminders disabled for this saved event.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Error', message: err.message });
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            My Event Wishlist
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {items.length} saved event(s) • Track deadlines, remaining seats, and optional pre-closing reminders.
          </p>
        </div>

        <Link
          to="/events"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Compass className="h-4 w-4" />
          Browse More Events
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
          Loading your saved events...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Heart className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-base font-semibold text-slate-800">
            Your Wishlist is Empty
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Save upcoming campus events you want to revisit or receive registration deadline reminders for.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const evt = item.event;
            if (!evt) return null;
            return (
              <article
                key={item.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                <div>
                  <EventMediaBanner
                    image={evt.image}
                    title={evt.title}
                    category={evt.category}
                    className="h-36 w-full"
                  />
                  <div className="space-y-2.5 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                        {evt.category}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.deadlinePassed
                            ? 'bg-red-50 text-red-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {item.deadlinePassed
                          ? 'Deadline Passed'
                          : evt.status || 'Open'}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">
                      {evt.title}
                    </h3>

                    <div className="space-y-1 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                        Event: {evt.date} • Deadline:{' '}
                        <strong>{evt.registrationDeadline || evt.date}</strong>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                        {evt.venue}
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-indigo-500" />
                        {item.remainingSeats} seat(s) left
                        {item.registrationStatus
                          ? ` • You: ${item.registrationStatus}`
                          : ''}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => handleToggleReminder(item)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      item.deadlineReminderEnabled
                        ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                        : 'border border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {item.deadlineReminderEnabled ? (
                      <Bell className="h-3 w-3" />
                    ) : (
                      <BellOff className="h-3 w-3" />
                    )}
                    {item.deadlineReminderEnabled ? 'Reminder On' : 'Muted'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/events/${item.eventId}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.eventId, evt.title)}
                      aria-label={`Remove ${evt.title}`}
                      className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
