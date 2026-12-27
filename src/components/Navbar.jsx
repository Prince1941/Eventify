import {
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCheck,
  LogOut,
  Mail,
  Menu,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/eventService';
import AccountSettingsModal from './AccountSettingsModal';

export default function Navbar({ isSidebarOpen = false, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const dropdownRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await getMyNotifications({ page: 1, limit: 8 });
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setUnreadCount(Number(data.unreadCount) || 0);
    } catch {
      // Silently ignore polling errors
    }
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    const timer = setTimeout(() => {
      loadNotifications();
    }, 0);
    const interval = setInterval(loadNotifications, 25000);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [user, loadNotifications]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const homePath = isAdmin
    ? '/admin'
    : user.role === 'organizer'
      ? '/admin/scanner'
      : '/student';

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  async function handleNotificationClick(notification) {
    if (!notification.read) {
      try {
        await markNotificationRead(notification.id || notification._id);
        setNotifications((prev) =>
          prev.map((n) =>
            (n.id || n._id) === (notification.id || notification._id)
              ? { ...n, read: true }
              : n
          )
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore error
      }
    }

    if (notification.actionUrl) {
      setNotificationsOpen(false);
      navigate(notification.actionUrl);
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore error
    }
  }

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={isSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              {isSidebarOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          )}

          <Link
            to={homePath}
            className="group flex items-center gap-2.5 text-slate-900"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-lg font-bold tracking-tight text-slate-900">
                Eventify
              </span>
              <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                College Event Management
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => {
                const next = !notificationsOpen;
                setNotificationsOpen(next);
                if (next) loadNotifications();
              }}
              aria-label="Notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="fixed inset-x-3 top-18 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Notifications
                    </h3>
                    <p className="text-xs text-slate-500">
                      {unreadCount} unread update(s)
                    </p>
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-xs text-slate-500">
                      No notifications yet. Activity updates will appear here.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id || n._id}
                        type="button"
                        onClick={() => handleNotificationClick(n)}
                        className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                          n.read ? 'bg-white' : 'bg-indigo-50/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900">
                            {n.title}
                          </p>
                          {!n.read && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {n.message}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                          <span>
                            {n.createdAt
                              ? new Date(n.createdAt).toLocaleString()
                              : ''}
                          </span>
                          <div className="flex items-center gap-2">
                            {n.emailDelivery?.status === 'sent' && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-600">
                                <Mail className="h-2.5 w-2.5" />
                                Emailed
                              </span>
                            )}
                            {n.actionUrl && (
                              <span className="font-semibold text-indigo-600">
                                Open →
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <Link
                  to="/notifications"
                  onClick={() => setNotificationsOpen(false)}
                  className="flex items-center justify-center gap-1.5 border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
                >
                  Open Notification Center &amp; Preferences
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            title="Edit Profile & Change Password"
            className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/90 px-2 py-1 transition hover:border-indigo-200 hover:bg-indigo-50/60 sm:gap-2 sm:px-3 sm:py-1.5"
          >
            {isAdmin ? (
              <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <UserCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            )}

            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="max-w-[74px] truncate text-xs font-semibold text-slate-800 sm:max-w-none sm:text-sm">
                {user.name}
              </span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase sm:px-2 sm:text-[10px] ${
                  isAdmin
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {user.role}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition-all duration-200 hover:border-red-200 hover:bg-red-50 hover:text-red-700 sm:px-3.5 sm:py-2 sm:text-sm"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>

      {accountModalOpen && (
        <AccountSettingsModal
          key={user?.id || user?._id || 'account-modal'}
          isOpen={accountModalOpen}
          onClose={() => setAccountModalOpen(false)}
        />
      )}
    </header>
  );
}
