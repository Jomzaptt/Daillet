import { createContext, useContext } from 'react';
import { RecordItem } from './db';

interface RecordModalContextType {
  openAdd: (type?: 'expense' | 'income') => void;
  openEdit: (record: RecordItem) => void;
}

const RecordModalContext = createContext<RecordModalContextType | undefined>(undefined);

export function useRecordModal() {
  const ctx = useContext(RecordModalContext);
  if (!ctx) throw new Error('useRecordModal must be used within RecordModalContext.Provider');
  return ctx;
}

export { RecordModalContext };
export type { RecordModalContextType };
