import { motion } from 'framer-motion';

const VARIANT_STYLES = {
  indigo: {
    iconBg: 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100',
    valueText: 'text-slate-900',
    badge: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100',
    accent: 'from-indigo-500 to-violet-500',
  },
  emerald: {
    iconBg: 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100',
    valueText: 'text-slate-900',
    badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
    accent: 'from-emerald-500 to-teal-500',
  },
  amber: {
    iconBg: 'bg-amber-50 text-amber-600 ring-1 ring-amber-100',
    valueText: 'text-slate-900',
    badge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
    accent: 'from-amber-500 to-orange-500',
  },
  violet: {
    iconBg: 'bg-violet-50 text-violet-600 ring-1 ring-violet-100',
    valueText: 'text-slate-900',
    badge: 'bg-violet-50 text-violet-700 ring-1 ring-violet-100',
    accent: 'from-violet-500 to-purple-500',
  },
};

export default function StatsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  variant = 'indigo',
  badge,
  index = 0,
}) {
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.indigo;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: index * 0.05, ease: 'easeOut' }}
      className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200/80 hover:shadow-md"
    >
      <div
        className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r opacity-0 transition-opacity duration-200 group-hover:opacity-100 ${styles.accent}`}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {title}
          </p>
          <p
            className={`mt-2 text-3xl font-bold tracking-tight ${styles.valueText}`}
          >
            {value}
          </p>
        </div>

        {Icon && (
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${styles.iconBg}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {(subtitle || badge) && (
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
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
    </motion.div>
  );
}
