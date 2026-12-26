import { createContext, useContext, useRef, useCallback, type ReactNode } from 'react';

type CloseFn = () => void;

interface ModalRegistryContextValue {
  register: (close: CloseFn) => void;
  unregister: (close: CloseFn) => void;
  hasOpenModal: () => boolean;
  closeTopModal: () => void;
}

const ModalRegistryContext = createContext<ModalRegistryContextValue | null>(null);

export function ModalRegistryProvider({ children }: { children: ReactNode }) {
  const modalsRef = useRef<CloseFn[]>([]);

  const register = useCallback((close: CloseFn) => {
    modalsRef.current.push(close);
  }, []);

  const unregister = useCallback((close: CloseFn) => {
    modalsRef.current = modalsRef.current.filter(fn => fn !== close);
  }, []);

  const hasOpenModal = useCallback(() => modalsRef.current.length > 0, []);

  const closeTopModal = useCallback(() => {
    const close = modalsRef.current.pop();
    close?.();
  }, []);

  return (
    <ModalRegistryContext.Provider value={{ register, unregister, hasOpenModal, closeTopModal }}>
      {children}
    </ModalRegistryContext.Provider>
  );
}

export function useModalRegistry() {
  const ctx = useContext(ModalRegistryContext);
  if (!ctx) {
    throw new Error('useModalRegistry must be used within ModalRegistryProvider');
  }
  return ctx;
}
