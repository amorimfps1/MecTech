import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastVariant = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  notify: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextToastId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, variant: ToastVariant = 'info') => {
      const id = nextToastId++;
      setToasts((prev) => [...prev, { id, message, variant }]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      {/* Nielsen #1: Visibilidade do status do sistema via toasts discretos */}
      <div
        className="no-print fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const borderStyle =
            toast.variant === 'success'
              ? 'border-[#059669] bg-white text-[#0F172A]'
              : toast.variant === 'error'
                ? 'border-[#DC2626] bg-white text-[#0F172A]'
                : 'border-[#0284C7] bg-white text-[#0F172A]';

          return (
            <div
              key={toast.id}
              className={`flex items-start gap-2.5 rounded-md border border-l-4 px-3.5 py-2.5 text-sm shadow-sm ${borderStyle}`}
            >
              {toast.variant === 'success' && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" strokeWidth={1.75} />
              )}
              {toast.variant === 'error' && (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={1.75} />
              )}
              {toast.variant === 'info' && (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" strokeWidth={1.75} />
              )}
              <span className="flex-1 leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="text-slate-400 hover:text-slate-700"
                aria-label="Fechar notificação"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
