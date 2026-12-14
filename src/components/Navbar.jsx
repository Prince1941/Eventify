import {
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const isAdmin = user.role === 'admin';

  const navItems = isAdmin
    ? [
        { to: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard, end: true },
        { to: '/admin/events', label: 'Manage Events', icon: PlusCircle },
        { to: '/events', label: 'All Events', icon: CalendarDays },
      ]
    : [
        { to: '/student', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/events', label: 'Browse Events', icon: CalendarDays },
        { to: '/student/registrations', label: 'My Registrations', icon: ClipboardCheck },
      ];

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          to={isAdmin ? '/admin' : '/student'}
          className="flex items-center gap-2.5 text-slate-900"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight">Eventify</span>
            <span className="hidden text-xs text-slate-500 sm:block">
              College Event Management
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span className="hidden md:inline">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 sm:flex">
            {isAdmin ? (
              <ShieldCheck className="h-4 w-4 text-amber-600" />
            ) : (
              <UserCheck className="h-4 w-4 text-emerald-600" />
            )}
            <span className="text-xs font-medium text-slate-700">{user.name}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                isAdmin
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {user.role}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
