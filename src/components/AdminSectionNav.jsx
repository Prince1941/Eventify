import {
  Activity,
  BarChart3,
  Building,
  Layers,
  LayoutDashboard,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';

const ADMIN_SECTIONS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/bulk', label: 'Bulk Operations', icon: Layers },
  { to: '/admin/logs', label: 'Activity Logs', icon: Activity },
  {
    to: '/admin/reports/departments',
    label: 'Department Reports',
    icon: Building,
  },
];

export default function AdminSectionNav() {
  return (
    <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
      {ADMIN_SECTIONS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Icon className="h-3.5 w-3.5" />
            {item.label}
          </NavLink>
        );
      })}
    </div>
  );
}
