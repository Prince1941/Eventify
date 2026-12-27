import {
  ArrowRight,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
  Mail,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Toast from '../components/Toast';
import { useAuth } from '../context/AuthContext';
import {
  getMyNotifications,
  getNotificationPreferences,
  markAllNotificationsRead,
  markNotificationRead,
  triggerEventRemindersRun,
  updateNotificationPreferences,
} from '../services/eventService';

const CATEGORY_OPTIONS = [
  { value: 'All', label: 'All Categories' },
  { value: 'registration', label: 'Registrations' },
  { value: 'approval', label: 'Approvals & Rejections' },
  { value: 'college_submission', label: 'College Submissions' },
  { value: 'team', label: 'Team Updates' },
  { value: 'reminder', label: 'Event Reminders' },
  { value: 'event_update', label: 'Event Changes' },
  { value: 'pass', label: 'Digital Passes' },
  { value: 'certificate', label: 'Certificates' },
  { value: 'attendance', label: 'Attendance Alerts' },
  { value: 'security', label: 'Security & Cancellations' },
];

const CATEGORY_BADGES = {
  registration: 'bg-indigo-50 text-indigo-700',
  approval: 'bg-emerald-50 text-emerald-700',
  college_submission: 'bg-amber-50 text-amber-800',
  team: 'bg-violet-50 text-violet-700',
  reminder: 'bg-amber-50 text-amber-800',
  event_update: 'bg-sky-50 text-sky-700',
  pass: 'bg-indigo-50 text-indigo-700',
  certificate: 'bg-emerald-50 text-emerald-700',
  attendance: 'bg-amber-50 text-amber-800',
  security: 'bg-rose-50 text-rose-700',
  general: 'bg-slate-100 text-slate-700',
};

const PREFERENCE_FIELDS = [
  {
    key: 'emailReminders',
    label: 'Email Event Reminders (24h & 1h)',
    desc: 'Receive reminder emails before upcoming approved events.',
  },
  {
    key: 'inAppReminders',
    label: 'In-App Event Reminders',
    desc: 'Receive countdown reminders inside the Notification Center.',
  },
  {
    key: 'eventUpdatesEmail',
    label: 'Venue & Event Detail Emails',
    desc: 'Receive emails for non-critical venue or description updates.',
  },
  {
    key: 'teamFinderUpdates',
    label: 'Team Registration & Member Updates',
    desc: 'Receive notifications when added to or updated on a team.',
  },
  {
    key: 'certificateEmails',
    label: 'Certificate Issued Emails',
    desc: 'Receive email alerts when verified certificates are issued.',
  },
];

export default function NotificationsPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [prefs, setPrefs] = useState({
    emailReminders: true,
    inAppReminders: true,
    eventUpdatesEmail: true,
    teamFinderUpdates: true,
    certificateEmails: true,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [runningReminders, setRunningReminders] = useState(false);
  const [toast, setToast] = useState(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getMyNotifications({
        page,
        limit: 10,
        unreadOnly: String(unreadOnly),
        category: categoryFilter,
      });
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setUnreadCount(Number(data.unreadCount) || 0);
      setTotalCount(Number(data.totalCount) || 0);
      setTotalPages(Number(data.totalPages) || 1);
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Load Failed',
        message: err.message || 'Could not load notifications.',
      });
    } finally {
      setLoading(false);
    }
  }, [page, unreadOnly, categoryFilter]);

  const loadPrefs = useCallback(async () => {
    try {
      const data = await getNotificationPreferences();
      if (data?.preferences) {
        setPrefs(data.preferences);
      }
    } catch {
      // Ignore error
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(loadNotifications, 0);
    return () => clearTimeout(id);
  }, [loadNotifications]);

  useEffect(() => {
    const id = setTimeout(loadPrefs, 0);
    return () => clearTimeout(id);
  }, [loadPrefs]);

  async function handleMarkRead(item) {
    if (item.read) return;
    try {
      await markNotificationRead(item.id || item._id);
      await loadNotifications();
    } catch (err) {
      setToast({ type: 'error', title: 'Update Failed', message: err.message });
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead();
      await loadNotifications();
      setToast({
        type: 'success',
        title: 'All Caught Up',
        message: 'All notifications marked as read.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Action Failed', message: err.message });
    }
  }

  async function handleSavePreferences(e) {
    e.preventDefault();
    if (savingPrefs) return;
    setSavingPrefs(true);
    try {
      const res = await updateNotificationPreferences(prefs);
      if (res?.preferences) setPrefs(res.preferences);
      setToast({
        type: 'success',
        title: 'Preferences Saved',
        message: 'Your optional notification preferences have been updated.',
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Save Failed', message: err.message });
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleRunReminders() {
    if (runningReminders) return;
    setRunningReminders(true);
    try {
      const res = await triggerEventRemindersRun();
      await loadNotifications();
      setToast({
        type: 'info',
        title: 'Reminder Sweep Completed',
        message: `Processed scheduled reminders (${res?.remindersDispatched || 0} dispatched).`,
      });
    } catch (err) {
      setToast({ type: 'error', title: 'Sweep Failed', message: err.message });
    } finally {
      setRunningReminders(false);
    }
  }

  return (
    <div className="animate-page-enter space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-100">
            <BellRing className="h-3.5 w-3.5" />
            Notification Center
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Notifications &amp; Preferences
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {unreadCount} unread • {totalCount} matching notification(s)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user?.role === 'admin' && (
            <button
              type="button"
              disabled={runningReminders}
              onClick={handleRunReminders}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-60"
            >
              {runningReminders ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Bell className="h-3.5 w-3.5" />
              )}
              Run Reminder Check
            </button>
          )}
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Paginated Notification List */}
        <section className="space-y-4 lg:col-span-2">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setUnreadOnly(false);
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  !unreadOnly
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnreadOnly(true);
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  unreadOnly
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                Unread ({unreadCount})
              </button>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-600" />
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Bell className="mx-auto mb-3 h-10 w-10 text-slate-300" />
              <p className="text-sm font-semibold text-slate-800">
                No notifications match this view
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Registration updates, event reminders, passes, and certificates appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => {
                const badgeStyle =
                  CATEGORY_BADGES[n.category] || CATEGORY_BADGES.general;
                const emailStatus = n.emailDelivery?.status;

                return (
                  <div
                    key={n.id || n._id}
                    className={`rounded-2xl border p-4 shadow-2xs transition ${
                      n.read
                        ? 'border-slate-200/90 bg-white'
                        : 'border-indigo-200 bg-indigo-50/35'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {!n.read && (
                          <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${badgeStyle}`}
                        >
                          {String(n.category || n.type).replace('_', ' ')}
                        </span>
                        {n.isCritical && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            <Lock className="h-2.5 w-2.5" />
                            Essential
                          </span>
                        )}
                        {emailStatus && emailStatus !== 'not_requested' && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              emailStatus === 'sent'
                                ? 'bg-emerald-50 text-emerald-700'
                                : emailStatus === 'failed'
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            <Mail className="h-2.5 w-2.5" />
                            Email {emailStatus}
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] text-slate-400">
                        {n.createdAt
                          ? new Date(n.createdAt).toLocaleString()
                          : ''}
                      </span>
                    </div>

                    <h3 className="mt-2 text-sm font-bold text-slate-900">
                      {n.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {n.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <div>
                        {n.actionUrl && (
                          <Link
                            to={n.actionUrl}
                            onClick={() => handleMarkRead(n)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                          >
                            {n.actionLabel || 'Open Related Page'}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>

                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(n)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Check className="h-3 w-3" />
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {totalPages > 1 && (
                <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs">
                  <span className="text-slate-500">
                    Page <strong>{page}</strong> of <strong>{totalPages}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right: Notification Preferences */}
        <aside className="space-y-4">
          <form
            onSubmit={handleSavePreferences}
            className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Notification Preferences
              </h2>
            </div>

            <div className="mt-4 space-y-3.5">
              {PREFERENCE_FIELDS.map((field) => (
                <label
                  key={field.key}
                  className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-slate-200/80 p-3 hover:bg-slate-50/70"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      {field.label}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                      {field.desc}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[field.key])}
                    onChange={(e) =>
                      setPrefs((prev) => ({
                        ...prev,
                        [field.key]: e.target.checked,
                      }))
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900">
              <p className="flex items-center gap-1 font-bold">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Protected Essential Alerts
              </p>
              <p className="mt-1 leading-relaxed text-amber-800">
                Registration confirmations, approvals/rejections, QR passes, event cancellations, and security updates remain active and cannot be disabled.
              </p>
            </div>

            <button
              type="submit"
              disabled={savingPrefs}
              className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingPrefs ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Save Preferences
            </button>
          </form>
        </aside>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
