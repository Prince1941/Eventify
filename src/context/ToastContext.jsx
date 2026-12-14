import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { createContext, useCallback, useContext, useState } from 'react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    container: 'border-emerald-200/90 bg-white text-slate-900',
    iconWrap: 'bg-emerald-50 text-emerald-600',
    bar: 'bg-emerald-500',
  },
  error: {
    icon: AlertCircle,
    container: 'border-red-200/90 bg-white text-slate-900',
    iconWrap: 'bg-red-50 text-red-600',
    bar: 'bg-red-500',
  },
  warning: {
    icon: AlertTriangle,
    container: 'border-amber-200/90 bg-white text-slate-900',
    iconWrap: 'bg-amber-50 text-amber-600',
    bar: 'bg-amber-500',
  },
  info: {
    icon: Info,
    container: 'border-indigo-200/90 bg-white text-slate-900',
    iconWrap: 'bg-indigo-50 text-indigo-600',
    bar: 'bg-indigo-500',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({ title, description, type = 'info', duration = 3500 }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => [...prev.slice(-3), { id, title, description, type, duration }]);

      if (duration > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, duration);
      }

      return id;
    },
    [dismissToast]
  );

  const toast = {
    success: (title, description) =>
      showToast({ title, description, type: 'success' }),
    error: (title, description) =>
      showToast({ title, description, type: 'error', duration: 4500 }),
    warning: (title, description) =>
      showToast({ title, description, type: 'warning', duration: 4000 }),
    info: (title, description) =>
      showToast({ title, description, type: 'info' }),
  };

  return (
    <ToastContext.Provider value={{ toast, dismissToast }}>
      {children}

      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
      >
        <AnimatePresence mode="popLayout">
          {toasts.map((item) => {
            const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
            const Icon = style.icon;
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                className={`pointer-events-auto relative overflow-hidden rounded-xl border p-3.5 shadow-lg shadow-slate-900/5 backdrop-blur-md ${style.container}`}
                role="status"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.iconWrap}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.title}
                    </p>
                    {item.description && (
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => dismissToast(item.id)}
                    aria-label="Dismiss notification"
                    className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {item.duration > 0 && (
                  <motion.div
                    initial={{ scaleX: 1 }}
                    animate={{ scaleX: 0 }}
                    transition={{ duration: item.duration / 1000, ease: 'linear' }}
                    style={{ transformOrigin: 'left' }}
                    className={`absolute right-0 bottom-0 left-0 h-0.5 opacity-80 ${style.bar}`}
                  />
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used inside a ToastProvider');
  }
  return context;
}
