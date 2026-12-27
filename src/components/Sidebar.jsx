import {
  Award,
  Bell,
  Building2,
  CalendarDays,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  Compass,
  LayoutDashboard,
  QrCode,
  ScanLine,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const STUDENT_NAV = [
  {
    to: '/student',
    label: 'Dashboard',
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: '/events',
    label: 'Browse Events',
    icon: Compass,
  },
  {
    to: '/student/registrations',
    label: 'My Registrations',
    icon: ClipboardCheck,
  },
  {
    to: '/student/passes',
    label: 'My Event Passes',
    icon: QrCode,
  },
  {
    to: '/student/certificates',
    label: 'My Certificates',
    icon: Award,
  },
  {
    to: '/student/find-team',
    label: 'Find My Team',
    icon: Users,
  },
  {
    to: '/notifications',
    label: 'Notifications',
    icon: Bell,
  },
];

const ADMIN_NAV = [
  {
    to: '/admin',
    label: 'Dashboard',
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: '/admin/events',
    label: 'Manage Events',
    icon: CalendarPlus,
  },
  {
    to: '/admin/registrations',
    label: 'Manage Registrations',
    icon: ClipboardList,
  },
  {
    to: '/admin/scanner',
    label: 'Attendance Scanner',
    icon: ScanLine,
  },
  {
    to: '/admin/attendance',
    label: 'Attendance Analytics',
    icon: UserCheck,
  },
  {
    to: '/admin/certificates',
    label: 'Certificates',
    icon: Award,
  },
  {
    to: '/admin/colleges',
    label: 'College Management',
    icon: Building2,
  },
  {
    to: '/events',
    label: 'All Campus Events',
    icon: CalendarDays,
  },
  {
    to: '/notifications',
    label: 'Notifications',
    icon: Bell,
  },
];

const ORGANIZER_NAV = [
  {
    to: '/admin/scanner',
    label: 'Attendance Scanner',
    icon: ScanLine,
  },
  {
    to: '/admin/attendance',
    label: 'Attendance Dashboard',
    icon: UserCheck,
  },
  {
    to: '/events',
    label: 'All Campus Events',
    icon: CalendarDays,
  },
  {
    to: '/notifications',
    label: 'Notifications',
    icon: Bell,
  },
];

export default function Sidebar({ isOpen = false, onClose }) {
  const { user } = useAuth();

  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const isOrganizer = user.role === 'organizer';
  const navItems = isAdmin
    ? ADMIN_NAV
    : isOrganizer
      ? ORGANIZER_NAV
      : STUDENT_NAV;

  return (
    <>
      {/* Mobile / tablet backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-xs transition-opacity lg:hidden"
        />
      )}

      <aside
        className={`fixed top-16 bottom-0 left-0 z-30 flex w-64 flex-col justify-between border-r border-slate-200 bg-white px-3 py-5 transition-transform duration-200 ease-out lg:static lg:top-auto lg:z-auto lg:min-h-[calc(100vh-4rem)] lg:translate-x-0 ${
          isOpen ? 'translate-x-0 shadow-xl lg:shadow-none' : '-translate-x-full'
        }`}
      >
        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {isAdmin
              ? 'Admin Portal'
              : isOrganizer
                ? 'Organizer Portal'
                : 'Student Portal'}
          </p>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                      isActive
                        ? 'bg-indigo-50 text-indigo-700 shadow-2xs ring-1 ring-indigo-100'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                          isActive ? 'text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'
                        }`}
                      />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                isAdmin
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {isAdmin ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <UserCheck className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user.name}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {user.department}
                {user.year ? ` • ${user.year}` : ''}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
