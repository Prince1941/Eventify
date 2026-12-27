import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from '../utils/validation';

const LEVEL_STYLES = {
  Weak: {
    badge: 'bg-red-100 text-red-700 border-red-200',
    bar: 'bg-red-500',
    text: 'text-red-600',
    description: 'Password does not meet the requirements.',
  },
  Medium: {
    badge: 'bg-amber-100 text-amber-800 border-amber-200',
    bar: 'bg-amber-500',
    text: 'text-amber-700',
    description: 'Some requirements are fulfilled, but others are missing.',
  },
  Strong: {
    badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    bar: 'bg-emerald-500',
    text: 'text-emerald-700',
    description: 'All requirements are fulfilled.',
  },
};

export default function PasswordStrengthIndicator({
  password = '',
  className = '',
}) {
  const { requirements, level, percent, metCount } =
    evaluatePasswordStrength(password);
  const style = LEVEL_STYLES[level];
  const hasInput = String(password || '').length > 0;

  return (
    <div
      className={`mt-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3 ${className}`}
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">
          Password strength
        </span>
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${style.badge}`}
        >
          {level}
        </span>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden="true">
        <div
          className={`h-1.5 rounded-full transition-colors ${
            hasInput ? style.bar : 'bg-slate-200'
          }`}
        />
        <div
          className={`h-1.5 rounded-full transition-colors ${
            metCount >= 3 ? style.bar : 'bg-slate-200'
          }`}
        />
        <div
          className={`h-1.5 rounded-full transition-colors ${
            percent === 100 ? style.bar : 'bg-slate-200'
          }`}
        />
      </div>

      <p className={`mt-1.5 text-[11px] font-medium ${style.text}`}>
        {style.description}
      </p>

      <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {requirements.map((item) => (
          <li
            key={item.key}
            className={`flex items-center gap-1.5 text-xs ${
              item.met
                ? 'font-medium text-emerald-700'
                : 'text-slate-500'
            }`}
          >
            {item.met ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="h-3 w-3 shrink-0 text-slate-300" />
            )}
            <span>
              {item.label} {item.met ? '✓' : ''}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
