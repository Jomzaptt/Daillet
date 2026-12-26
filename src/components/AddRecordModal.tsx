import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  encrypt,
  decrypt,
  getNextOrder,
  type EntryType,
  type EventItem,
  type RecordItem,
} from '../lib/db';
import { getCategoryColor, getCategoryIcon } from '../lib/categoryColor';
import { useClosable } from '../lib/useClosable';
import { ModalShell, SegmentedControl } from './Primitives';

const INPUT_CLASS =
  'w-full rounded-xl border border-input bg-transparent px-3.5 py-2.5 text-[14px] transition-colors duration-120 focus:border-primary focus:outline-none';

export default function AddRecordModal({
  onClose,
  onSaved,
  defaultType = 'expense',
  defaultDate,
  defaultEventId,
  dateRange,
  record,
}: {
  onClose: () => void;
  onSaved?: (id?: number) => void;
  defaultType?: EntryType;
  defaultDate?: string;
  defaultEventId?: number;
  dateRange?: { start: string; end: string };
  record?: RecordItem;
}) {
  const { t } = useTranslation();
  const { closing, triggerClose } = useClosable(onClose, 180);
  const [type, setType] = useState<EntryType>(record?.type || defaultType);
  const [amount, setAmount] = useState(() => (record ? decrypt(record.amount) : ''));
  const [categoryId, setCategoryId] = useState<number | null>(record?.categoryId ?? null);
  const [date, setDate] = useState(() => record?.date || defaultDate || format(new Date(), 'yyyy-MM-dd'));
  const [note, setNote] = useState(() => (record ? decrypt(record.note) : ''));
  const [matchingEvents, setMatchingEvents] = useState<EventItem[]>([]);
  const [autoEventId, setAutoEventId] = useState<number | null>(record?.eventId ?? null);

  const categories = useLiveQuery(() => db.categories.where('type').equals(type).toArray(), [type]);

  useEffect(() => {
    if (categories?.length && categoryId === null) setCategoryId(categories[0].id!);
  }, [categories, categoryId]);

  const initializedRef = useRef(false);
  const userUncheckedRef = useRef(Boolean(record && record.eventId === undefined));
  const recordEventId = record?.eventId;
  const isEditMode = Boolean(record);

  useEffect(() => {
    if (defaultEventId) {
      setMatchingEvents([]);
      setAutoEventId(null);
      initializedRef.current = true;
      return;
    }

    let active = true;
    db.events.toArray().then((events) => {
      if (!active) return;
      const matches = events.filter((e) => e.startDate <= date && e.endDate >= date);
      const current = recordEventId ? events.find((e) => e.id === recordEventId) : undefined;
      const list =
        current && !initializedRef.current && (current.startDate > date || current.endDate < date)
          ? [current, ...matches]
          : matches;
      setMatchingEvents(list);

      if (!initializedRef.current) {
        initializedRef.current = true;
        if (!isEditMode) setAutoEventId(list[0]?.id ?? null);
        return;
      }

      setAutoEventId((prev) =>
        prev !== null
          ? list.some((e) => e.id === prev)
            ? prev
            : (list[0]?.id ?? null)
          : userUncheckedRef.current
            ? null
            : (list[0]?.id ?? null)
      );
    });

    return () => {
      active = false;
    };
  }, [date, defaultEventId, recordEventId, isEditMode]);

  const numericAmount = Number(amount);
  const canSave = Boolean(
    date && categoryId && amount.trim() && Number.isFinite(numericAmount) && numericAmount > 0
  );

  const handleSave = async () => {
    if (!canSave || !categoryId) return;
    try {
      const payload = {
        type,
        amount: encrypt(amount.trim()),
        categoryId,
        date,
        note: encrypt(note),
        eventId: defaultEventId || autoEventId || undefined,
      };
      if (record?.id) {
        const order =
          record.type !== type || record.date !== date ? await getNextOrder(type, date) : record.order;
        await db.records.update(record.id, { ...payload, order });
        onSaved?.(undefined);
      } else {
        const newId = await db.records.add({
          ...payload,
          timestamp: Date.now(),
          order: await getNextOrder(type, date),
        });
        onSaved?.(Number(newId));
      }
      triggerClose();
    } catch (err) {
      console.error('Failed to save record:', err);
    }
  };

  return (
    <ModalShell
      closing={closing}
      onClose={triggerClose}
      title={record ? t('edit_record') : t('add_record')}
      closeLabel={t('close')}
    >
      <div className="mb-5">
        <SegmentedControl
          value={type}
          onChange={(next) => {
            if (next !== type) {
              setType(next);
              setCategoryId(null);
            }
          }}
          itemClassName="flex-1 py-2 text-[14px]"
          options={[
            { value: 'expense', label: t('expenses') },
            { value: 'income', label: t('income') },
          ]}
        />
      </div>

      <div className="space-y-5">
        <div className="flex items-baseline justify-center border-b border-border py-4 transition-colors duration-120 focus-within:border-primary">
          <span className="mr-1.5 text-[22px] text-muted-foreground">¥</span>
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-label={t('amount')}
            style={{ width: `${Math.max(4.5, (amount.length || 4) + 0.8)}ch` }}
            className="max-w-full bg-transparent text-center text-[40px] font-medium leading-none tracking-[-0.03em] tabular-nums placeholder:text-muted-foreground/35 focus:outline-none"
            placeholder="0.00"
            autoFocus
          />
        </div>

        <div>
          <label className="mb-2 block text-[12px] text-muted-foreground">{t('category')}</label>
          <div className="grid grid-cols-4 gap-2">
            {categories?.map((cat) => {
              const Icon = getCategoryIcon(cat.icon, type);
              const color = getCategoryColor(cat.id);
              const selected = categoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setCategoryId(cat.id!)}
                  className={`flex flex-col items-center justify-center rounded-xl p-2.5 transition-all duration-120 active:scale-[0.97] ${
                    selected ? `${color.solid} ${color.onSolid}` : `${color.soft} ${color.text} hover:opacity-85`
                  }`}
                >
                  <Icon size={20} strokeWidth={1.5} className="mb-1" />
                  <span className="max-w-full truncate text-[12px] leading-tight">{decrypt(cat.name)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-[12px] text-muted-foreground">{t('date')}</label>
            <input
              type="date"
              value={date}
              min={dateRange?.start}
              max={dateRange?.end}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] text-muted-foreground">{t('note')}</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={INPUT_CLASS}
              placeholder={t('note')}
            />
          </div>
        </div>

        {!defaultEventId && matchingEvents.length > 0 && (
          <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
            <p className="text-[12px] font-medium text-muted-foreground">{t('auto_assign_event')}</p>
            {matchingEvents.map((event) => (
              <label key={event.id} className="flex cursor-pointer items-center gap-2 text-[14px]">
                <input
                  type="checkbox"
                  checked={autoEventId === event.id}
                  onChange={(e) => {
                    userUncheckedRef.current = !e.target.checked;
                    setAutoEventId(e.target.checked ? event.id! : null);
                  }}
                  className="h-4 w-4 rounded border-primary accent-primary"
                />
                {decrypt(event.name)}
              </label>
            ))}
          </div>
        )}

        <button
          onClick={handleSave}
          disabled={!canSave}
          className="w-full rounded-xl bg-primary py-3 text-[15px] font-medium text-primary-foreground transition-all duration-120 hover:bg-primary/90 active:scale-[0.98] disabled:opacity-40"
        >
          {t('save')}
        </button>
      </div>
    </ModalShell>
  );
}
