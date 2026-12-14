import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarDays,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  Compass,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserCheck,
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
    to: '/events',
    label: 'Browse Events',
    icon: CalendarDays,
  },
];

export default function Sidebar({
  isOpen = false,
  onClose,
  isCollapsed = false,
  onToggleCollapse,
}) {
  const { user } = useAuth();

  if (!user) return null;

  const isAdmin = user.role === 'admin';
  const navItems = isAdmin ? ADMIN_NAV : STUDENT_NAV;

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          />
        )}
      </AnimatePresence>

      <aside
        className={`fixed top-16 bottom-0 left-0 z-30 flex flex-col justify-between border-r border-slate-200/80 bg-white px-3 py-4 transition-all duration-200 ease-out lg:sticky lg:top-16 lg:z-auto lg:h-[calc(100vh-4rem)] lg:translate-x-0 ${
          isCollapsed ? 'lg:w-[76px]' : 'lg:w-64'
        } w-64 ${
          isOpen ? 'translate-x-0 shadow-2xl lg:shadow-none' : '-translate-x-full'
        }`}
      >
        <div>
          <div
            className={`mb-3 flex items-center ${
              isCollapsed ? 'justify-center' : 'justify-between px-2.5'
            }`}
          >
            {!isCollapsed && (
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                {isAdmin ? 'Admin Workspace' : 'Student Workspace'}
              </span>
            )}

            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          <nav className="space-y-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  title={isCollapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex items-center rounded-xl py-2.5 text-sm font-medium transition-colors duration-150 ${
                      isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
                    } ${
                      isActive
                        ? 'text-indigo-700'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="sidebarActivePill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-xl bg-indigo-50/90 ring-1 ring-indigo-100"
                        />
                      )}
                      {isActive && (
                        <span className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-indigo-600" />
                      )}
                      <Icon
                        className={`relative z-10 h-4 w-4 shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                          isActive
                            ? 'text-indigo-600'
                            : 'text-slate-400 group-hover:text-slate-700'
                        }`}
                      />
                      {!isCollapsed && (
                        <span className="relative z-10 truncate">{item.label}</span>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div
          className={`mt-6 rounded-xl border border-slate-200/80 bg-gradient-to-br from-slate-50 to-indigo-50/30 ${
            isCollapsed ? 'p-2' : 'p-3.5'
          }`}
        >
          <div
            className={`flex items-center ${
              isCollapsed ? 'justify-center' : 'gap-2.5'
            }`}
          >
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

            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {user.department}
                  {user.year ? ` • ${user.year}` : ''}
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
