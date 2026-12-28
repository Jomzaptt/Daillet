import { useState, useRef, useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { formatMoney } from '../lib/format';

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  itemClassName = 'flex-1 py-1.5 text-[13px]',
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  itemClassName?: string;
}) {
  return (
    <div className="flex rounded-xl bg-muted p-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`rounded-lg font-medium transition-all duration-120 ${itemClassName} ${
            value === opt.value
              ? 'bg-background text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function ModalShell({
  closing,
  onClose,
  title,
  closeLabel,
  variant = 'sheet',
  children,
}: {
  closing: boolean;
  onClose: () => void;
  title?: string;
  closeLabel?: string;
  variant?: 'sheet' | 'dialog';
  children: ReactNode;
}) {
  const isSheet = variant === 'sheet';
  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`fixed inset-0 flex justify-center ${
        isSheet ? 'z-[100] items-end bg-black/35 sm:items-center' : 'z-[200] items-center bg-black/30 px-7'
      } ${closing ? 'pointer-events-none animate-fade-out' : 'animate-fade-in'}`}
    >
      <div
        role={isSheet ? 'dialog' : 'alertdialog'}
        aria-modal="true"
        aria-label={title}
        className={
          isSheet
            ? `max-h-[min(90dvh,calc(100dvh-var(--sat)-1rem))] w-full max-w-md overflow-y-auto rounded-t-xl bg-background px-6 pt-3 pb-[calc(1.25rem+var(--sab))] shadow-xl sm:rounded-xl sm:p-6 ${
                closing ? 'animate-sheet-out sm:animate-pop-out' : 'animate-sheet-in sm:animate-pop-in'
              }`
            : `w-full max-w-sm rounded-xl bg-background p-6 shadow-xl ${
                closing ? 'animate-pop-out' : 'animate-pop-in'
              }`
        }
      >
        {isSheet && (
          <>
            <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-border sm:hidden" />
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-[18px] font-medium text-foreground">{title}</h2>
              <button
                onClick={onClose}
                aria-label={closeLabel}
                className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors duration-120 hover:bg-muted hover:text-foreground"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>
          </>
        )}
        {children}
      </div>
    </div>
  );
}

export function AnimatedMoney({
  value,
  symbolClassName = 'mr-1 align-[0.35em] text-[0.48em] font-normal text-muted-foreground',
  duration = 320,
}: {
  value: number;
  symbolClassName?: string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(value);
  const currentRef = useRef(value);

  useEffect(() => {
    const from = currentRef.current;
    if (from === value) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      currentRef.current = value;
      setDisplay(value);
      return;
    }

    const start = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const next = from + (value - from) * (1 - (1 - progress) ** 3);
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) rafId = requestAnimationFrame(tick);
      else currentRef.current = value;
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, duration]);

  return (
    <>
      <span className={symbolClassName}>¥</span>
      {formatMoney(display)}
    </>
  );
}
