import {
  CalendarDays,
  LogOut,
  Menu,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ isSidebarOpen = false, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const isAdmin = user.role === 'admin';

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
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
            to={isAdmin ? '/admin' : '/student'}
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

        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50/90 px-2.5 py-1 sm:px-3 sm:py-1.5">
            {isAdmin ? (
              <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600" />
            ) : (
              <UserCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            )}

            <div className="flex items-center gap-2">
              <span className="max-w-[110px] truncate text-xs font-semibold text-slate-800 sm:max-w-none sm:text-sm">
                {user.name}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                  isAdmin
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {user.role}
              </span>
            </div>
          </div>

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
    </header>
  );
}
