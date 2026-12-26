import { useState, useRef, useCallback, useEffect } from 'react';

const modalStack: Array<() => void> = [];

export const hasOpenModal = () => modalStack.length > 0;
export const closeTopModal = () => modalStack[modalStack.length - 1]?.();

export function useClosable(onClose: () => void, duration = 180) {
  const [closing, setClosing] = useState(false);
  const timerRef = useRef<number>();
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const triggerClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onCloseRef.current();
      return;
    }
    setClosing(true);
    timerRef.current = window.setTimeout(() => onCloseRef.current(), duration);
  }, [duration]);

  useEffect(() => {
    modalStack.push(triggerClose);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modalStack[modalStack.length - 1] === triggerClose) triggerClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      const idx = modalStack.lastIndexOf(triggerClose);
      if (idx !== -1) modalStack.splice(idx, 1);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [triggerClose]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return { closing, triggerClose };
}

export function useFlashId(duration = 700) {
  const [flashId, setFlashId] = useState<number | null>(null);
  const timerRef = useRef<number>();

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const triggerFlash = useCallback(
    (id?: number) => {
      if (id === undefined) return;
      setFlashId(id);
      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setFlashId(null), duration);
    },
    [duration]
  );

  return { flashId, triggerFlash };
}
