import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { X, Wallet, Banknote, Utensils, Home, Car, Coffee, Gamepad2, ShoppingBag, Briefcase, Gift, PiggyBank, TrendingUp } from 'lucide-react';
import { db, encrypt, decrypt, EventItem, RecordItem, getNextOrder } from '../lib/db';
import { useModalRegistry } from '../lib/modalContext.tsx';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';

const expenseIcons: Record<string, React.ElementType> = {
  Wallet, Utensils, Home, Car, Coffee, Gamepad2, ShoppingBag
};

const incomeIcons: Record<string, React.ElementType> = {
  Banknote, Briefcase, Gift, PiggyBank, TrendingUp
};

const categoryColors = [
  { bg: 'bg-chart-1/15', text: 'text-chart-1', activeBg: 'bg-chart-1', activeText: 'text-white' },
  { bg: 'bg-chart-2/15', text: 'text-chart-2', activeBg: 'bg-chart-2', activeText: 'text-white' },
  { bg: 'bg-chart-3/15', text: 'text-chart-3', activeBg: 'bg-chart-3', activeText: 'text-white' },
  { bg: 'bg-chart-4/15', text: 'text-chart-4', activeBg: 'bg-chart-4', activeText: 'text-white' },
  { bg: 'bg-chart-5/15', text: 'text-chart-5', activeBg: 'bg-chart-5', activeText: 'text-white' },
];

export default function AddRecordModal({
  onClose,
  defaultType = 'expense',
  defaultEventId,
  dateRange,
  record
}: {
  onClose: () => void,
  defaultType?: 'expense' | 'income',
  defaultEventId?: number,
  dateRange?: { start: string, end: string },
  record?: RecordItem
}) {
  const { t } = useTranslation();
  const [type, setType] = useState<'expense' | 'income'>(record?.type || defaultType);
  const [amount, setAmount] = useState(record ? decrypt(record.amount) : '');
  const [categoryId, setCategoryId] = useState<number | null>(record?.categoryId ?? null);
  const [date, setDate] = useState(record?.date || format(new Date(), 'yyyy-MM-dd'));
  const [note, setNote] = useState(record ? decrypt(record.note) : '');
  const [matchingEvents, setMatchingEvents] = useState<EventItem[]>([]);
  const [autoEventId, setAutoEventId] = useState<number | null>(record?.eventId ?? null);
  const [categoryType, setCategoryType] = useState<'expense' | 'income'>(record?.type || defaultType);

  const { register, unregister } = useModalRegistry();
  useEffect(() => {
    register(onClose);
    return () => unregister(onClose);
  }, [onClose, register, unregister]);

  const categories = useLiveQuery(
    () => db.categories.where('type').equals(type).toArray(),
    [type]
  );

  useEffect(() => {
    if (type !== categoryType) {
      setCategoryId(null);
      setCategoryType(type);
    }
  }, [type, categoryType]);

  useEffect(() => {
    if (categories && categories.length > 0 && !categoryId) {
      setCategoryId(categories[0].id!);
    }
  }, [categories, categoryId]);

  const initializedRef = useRef(false);

  const recordEventId = record?.eventId;
  const isEditMode = Boolean(record);

  useEffect(() => {
    if (defaultEventId) {
      setMatchingEvents([]);
      setAutoEventId(null);
      initializedRef.current = true;
      return;
    }
    db.events.toArray().then(events => {
      const matches = events.filter(e => e.startDate <= date && e.endDate >= date);
      const currentEvent = recordEventId ? events.find(e => e.id === recordEventId) : undefined;
      const displayEvents = currentEvent && !matches.some(e => e.id === currentEvent.id)
        ? [currentEvent, ...matches]
        : matches;
      setMatchingEvents(displayEvents);

      if (!initializedRef.current) {
        initializedRef.current = true;
        if (!isEditMode) {
          setAutoEventId(displayEvents[0]?.id ?? null);
        }
        return;
      }

      setAutoEventId(prev => {
        const stillAvailable = displayEvents.some(e => e.id === prev);
        if (!stillAvailable && displayEvents.length > 0) {
          return displayEvents[0].id!;
        }
        return prev;
      });
    });
  }, [date, defaultEventId, recordEventId, isEditMode]);

  const handleSave = async () => {
    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0 || !categoryId) return;

    try {
      const payload = {
        type,
        amount: encrypt(amount),
        categoryId,
        date,
        note: encrypt(note),
        eventId: defaultEventId || autoEventId || undefined
      };

      if (record?.id) {
        const orderChanged = record.type !== type || record.date !== date;
        const order = orderChanged ? await getNextOrder(type, date) : record.order;
        await db.records.update(record.id, {
          ...payload,
          order
        });
      } else {
        const order = await getNextOrder(type, date);
        await db.records.add({
          ...payload,
          timestamp: Date.now(),
          order
        });
      }

      onClose();
    } catch (err) {
      console.error('Failed to save record:', err);
    }
  };

  const icons = type === 'expense' ? expenseIcons : incomeIcons;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-t-2xl bg-background p-6 shadow-xl sm:rounded-2xl animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold">{record ? t('edit_record') : t('add_record')}</h2>
          <button onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-muted">
            <X size={20} />
          </button>
        </div>

        <div className="mb-6 flex rounded-lg bg-muted p-1">
          <button
            className={`flex-1 rounded-md py-2 text-sm font-medium transition-all ${
              type === 'expense' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => { setType('expense'); setCategoryId(null); }}
          >
            {t('expenses')}
          </button>
          <button
            className={`flex-1 rounded-md py-2 text-sm font-medium transition-all ${
              type === 'income' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
            }`}
            onClick={() => { setType('income'); setCategoryId(null); }}
          >
            {t('income')}
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-muted-foreground">{t('amount')}</label>
            <input
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border bg-transparent px-3 py-2.5 text-xl font-semibold tabular-nums focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="0.00"
              autoFocus
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-muted-foreground">{t('category')}</label>
            <div className="grid grid-cols-4 gap-2">
              {categories?.map((cat, index) => {
                const Icon = icons[cat.icon] || Wallet;
                const isSelected = categoryId === cat.id;
                const color = categoryColors[index % categoryColors.length];
                return (
                  <button
                    key={cat.id}
                    onClick={() => setCategoryId(cat.id!)}
                    className={`flex flex-col items-center justify-center rounded-lg p-2 transition-all duration-200 ${
                      isSelected
                        ? `${color.activeBg} ${color.activeText} shadow-sm scale-105`
                        : `${color.bg} ${color.text} hover:scale-105`
                    }`}
                  >
                    <Icon size={22} className="mb-1" />
                    <span className="text-xs leading-tight">{decrypt(cat.name)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-muted-foreground">{t('date')}</label>
              <input
                type="date"
                value={date}
                min={dateRange?.start}
                max={dateRange?.end}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-muted-foreground">{t('note')}</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                placeholder={t('note')}
              />
            </div>
          </div>

          {!defaultEventId && matchingEvents.length > 0 && (
            <div className="rounded-lg bg-muted/50 border p-3 space-y-2">
              <p className="text-sm font-medium">{t('auto_assign_event')}</p>
              {matchingEvents.map(event => (
                <label key={event.id} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoEventId === event.id}
                    onChange={(e) => setAutoEventId(e.target.checked ? event.id! : null)}
                    className="h-4 w-4 rounded border-primary accent-primary"
                  />
                  {decrypt(event.name)}
                </label>
              ))}
            </div>
          )}

          <div className="pt-2">
            <button
              onClick={handleSave}
              disabled={!amount || !categoryId}
              className="w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:shadow-md disabled:opacity-50 disabled:hover:shadow-sm"
            >
              {t('save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
