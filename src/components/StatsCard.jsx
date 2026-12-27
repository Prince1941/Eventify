import AnimatedCounter from './AnimatedCounter';

const VARIANT_STYLES = {
  indigo: {
    iconBg: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100',
    valueText: 'text-slate-900',
    badge: 'bg-indigo-50 text-indigo-700',
  },
  emerald: {
    iconBg: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100',
    valueText: 'text-emerald-700',
    badge: 'bg-emerald-50 text-emerald-700',
  },
  amber: {
    iconBg: 'bg-amber-50 text-amber-600 ring-1 ring-amber-100',
    valueText: 'text-amber-700',
    badge: 'bg-amber-50 text-amber-700',
  },
  slate: {
    iconBg: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
    valueText: 'text-slate-900',
    badge: 'bg-slate-100 text-slate-700',
  },
};

export default function StatsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  variant = 'indigo',
  badge,
  depthAccent = true,
}) {
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.indigo;

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-200/80 hover:shadow-lg ${
        depthAccent ? 'hover:ring-1 hover:ring-indigo-100/80' : ''
      }`}
    >
      <div className="pointer-events-none absolute -top-10 -right-10 h-24 w-24 rounded-full bg-indigo-500/[0.04] opacity-0 blur-xl transition-opacity duration-300 group-hover:opacity-100" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className={`mt-2 text-3xl font-bold tracking-tight ${styles.valueText}`}>
            <AnimatedCounter value={value} />
          </p>
        </div>

        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-2 ${styles.iconBg}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {(subtitle || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {subtitle ? (
            <span className="truncate text-xs text-slate-500">{subtitle}</span>
          ) : (
            <span />
          )}
          {badge && (
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${styles.badge}`}
            >
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
