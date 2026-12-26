import { createContext, useContext } from 'react';
import type { EntryType, RecordItem } from './db';

interface RecordModalContextType {
  openAdd: (type?: EntryType, defaultDate?: string) => void;
  openEdit: (record: RecordItem) => void;
  setActiveDate: (date?: string) => void;
  lastAddedId: number | null;
}

const RecordModalContext = createContext<RecordModalContextType | undefined>(undefined);

export function useRecordModal() {
  const ctx = useContext(RecordModalContext);
  if (!ctx) throw new Error('useRecordModal must be used within RecordModalContext.Provider');
  return ctx;
}

export { RecordModalContext };
export type { RecordModalContextType };
