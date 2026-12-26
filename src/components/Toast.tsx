import { useState, useCallback, useRef, useEffect, type ReactNode } from 'react';
import { ToastContext, type ToastTone } from '../lib/toastContext';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
  leaving: boolean;
}

const TONE_CLASS: Record<ToastTone, string> = {
  default: 'bg-foreground text-background',
  success: 'bg-foreground text-background',
  error: 'bg-destructive text-destructive-foreground',
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const show = useCallback((message: string, tone: ToastTone = 'default') => {
    clearTimers();
    const id = Date.now();
    setToast({ id, message, tone, leaving: false });
    timersRef.current.push(
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? { ...prev, leaving: true } : prev));
      }, 2400),
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 2600)
    );
  }, []);

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`fixed left-1/2 z-[300] -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-medium shadow-lg bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 ${TONE_CLASS[toast.tone]} ${toast.leaving ? 'animate-fade-out' : 'animate-toast-in'}`}
        >
          {toast.message}
        </div>
      )}
    </ToastContext.Provider>
  );
}
