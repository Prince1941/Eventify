import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect } from 'react';

const TOAST_STYLES = {
  success: {
    container: 'border-emerald-200/90 bg-white text-slate-900 shadow-lg shadow-emerald-950/5',
    accent: 'bg-emerald-500',
    iconWrap: 'bg-emerald-50 text-emerald-600',
    Icon: CheckCircle2,
  },
  error: {
    container: 'border-red-200/90 bg-white text-slate-900 shadow-lg shadow-red-950/5',
    accent: 'bg-red-500',
    iconWrap: 'bg-red-50 text-red-600',
    Icon: AlertCircle,
  },
  info: {
    container: 'border-indigo-200/90 bg-white text-slate-900 shadow-lg shadow-indigo-950/5',
    accent: 'bg-indigo-600',
    iconWrap: 'bg-indigo-50 text-indigo-600',
    Icon: Info,
  },
};

export default function Toast({ toast, onDismiss, duration = 4000 }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => {
      onDismiss();
    }, duration);
    return () => clearTimeout(timer);
  }, [toast, duration, onDismiss]);

  if (!toast) return null;

  const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
  const Icon = style.Icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 w-full max-w-sm pl-4 sm:right-6 sm:bottom-6 sm:pl-0"
    >
      <div
        className={`animate-toast-enter relative flex items-start gap-3 overflow-hidden rounded-2xl border p-4 ${style.container}`}
      >
        <span
          className={`absolute top-0 bottom-0 left-0 w-1 ${style.accent}`}
          aria-hidden="true"
        />
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.iconWrap}`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          {toast.title && (
            <p className="text-xs font-bold tracking-tight text-slate-900">
              {toast.title}
            </p>
          )}
          <p className="text-xs leading-relaxed text-slate-600">
            {toast.message}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
