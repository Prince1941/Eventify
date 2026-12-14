import {
  Activity,
  CalendarPlus,
  CheckCircle2,
  Pencil,
  Trash2,
  XCircle,
} from 'lucide-react';

const TYPE_STYLES = {
  registration: {
    icon: CheckCircle2,
    wrap: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100',
  },
  cancel: {
    icon: XCircle,
    wrap: 'bg-amber-50 text-amber-600 ring-1 ring-amber-100',
  },
  event: {
    icon: CalendarPlus,
    wrap: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100',
  },
  update: {
    icon: Pencil,
    wrap: 'bg-violet-50 text-violet-600 ring-1 ring-violet-100',
  },
  delete: {
    icon: Trash2,
    wrap: 'bg-red-50 text-red-600 ring-1 ring-red-100',
  },
};

export default function RecentActivity({ activities = [] }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Recent Activity
          </h2>
          <p className="text-xs text-slate-500">
            Latest updates across campus events
          </p>
        </div>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
          <Activity className="h-4 w-4" />
        </div>
      </div>

      {activities.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center text-xs text-slate-500">
          No recent activity yet. Actions on events will appear here.
        </div>
      ) : (
        <div className="space-y-3">
          {activities.slice(0, 5).map((item) => {
            const style = TYPE_STYLES[item.type] || TYPE_STYLES.event;
            const Icon = style.icon;
            return (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3 transition-colors hover:bg-slate-50"
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.wrap}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium leading-relaxed text-slate-800">
                    {item.message}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {item.timeLabel}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
