import { Award, Lock, ShieldCheck, Sparkles, Star, Trophy } from 'lucide-react';

const ICON_BY_CATEGORY = {
  participation: Award,
  volunteer: ShieldCheck,
  competition: Trophy,
  team: Sparkles,
  special: Star,
};

/**
 * Tactile 3D CSS metallic emblem for Student Achievement Badges.
 * Uses GPU-composited transforms and respects prefers-reduced-motion cleanly.
 */
export default function AnimatedBadgeEmblem({
  category = 'special',
  unlocked = false,
  size = 'md',
}) {
  const Icon = unlocked ? ICON_BY_CATEGORY[category] || Award : Lock;
  const dimensions =
    size === 'sm' ? 'h-11 w-11 rounded-xl' : 'h-14 w-14 rounded-2xl';
  const iconSize = size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';

  if (!unlocked) {
    return (
      <div
        className={`perspective-1000 relative inline-flex shrink-0 items-center justify-center ${dimensions} border border-slate-200 bg-slate-100 text-slate-400 shadow-inner transition-transform duration-300 group-hover:scale-105`}
      >
        <Icon className={iconSize} />
      </div>
    );
  }

  return (
    <div
      className={`animate-float-subtle perspective-1000 group relative inline-flex shrink-0 items-center justify-center ${dimensions} border border-indigo-200/70 bg-gradient-to-br from-indigo-600 via-violet-600 to-amber-500 p-[2px] shadow-md transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 group-hover:rotate-3`}
    >
      <div className="flex h-full w-full items-center justify-center rounded-[inherit] bg-gradient-to-br from-white via-indigo-50 to-violet-100 text-indigo-700 shadow-inner">
        <Icon className={iconSize} />
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -right-1 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-white"
      />
    </div>
  );
}
