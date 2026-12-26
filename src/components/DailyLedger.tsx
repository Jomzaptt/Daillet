import { useState, useEffect, useMemo, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, format, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Receipt, TrendingUp } from 'lucide-react';
import { db, type EntryType } from '../lib/db';
import { useRecordModal } from '../lib/recordModalContext';
import { aggregateByCategory } from '../lib/reportHelpers';
import { formatDayHeading } from '../lib/format';
import { AnimatedMoney } from './Primitives';
import CategoryBreakdown from './CategoryBreakdown';
import SortableRecordList from './SortableRecordList';
import ConfirmModal from './ConfirmModal';

export default function DailyLedger({ type }: { type: EntryType }) {
  const { t, i18n } = useTranslation();
  const { openEdit, setActiveDate, lastAddedId } = useRecordModal();
  const todayStr = format(new Date(), 'yyyy-MM-dd');

  const [currentDate, setCurrentDate] = useState(todayStr);
  const [slideDir, setSlideDir] = useState(0);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  useEffect(() => {
    setActiveDate(currentDate);
    return () => setActiveDate(undefined);
  }, [currentDate, setActiveDate]);

  const categories = useLiveQuery(() => db.categories.where('type').equals(type).toArray(), [type]);
  const records = useLiveQuery(
    () => db.records.where('[type+date]').equals([type, currentDate]).sortBy('order'),
    [type, currentDate]
  );

  const unknownLabel = t('unknown');
  const { categoryBreakdown, total } = useMemo(() => {
    const items = aggregateByCategory(records || [], categories || [], unknownLabel);
    let sum = 0;
    for (let i = 0; i < items.length; i++) sum += items[i].amount;
    return { categoryBreakdown: items, total: sum };
  }, [records, categories, unknownLabel]);

  const stepDate = (delta: number) => {
    setSlideDir(delta > 0 ? 1 : -1);
    setCurrentDate((prev) => format(addDays(parseISO(prev), delta), 'yyyy-MM-dd'));
  };

  const pickDate = (next: string) => {
    if (!next || next === currentDate) return;
    setSlideDir(next > currentDate ? 1 : -1);
    setCurrentDate(next);
  };

  const confirmDelete = async () => {
    if (deleteId === null) return;
    await db.records.delete(deleteId);
    setDeleteId(null);
  };

  const isToday = currentDate === todayStr;
  const captionKey =
    type === 'expense' ? (isToday ? 'today_expense' : 'day_expense') : isToday ? 'today_income' : 'day_income';
  const EmptyIcon = type === 'income' ? TrendingUp : Receipt;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div className="-ml-2 flex items-center gap-1">
          <button
            onClick={() => stepDate(-1)}
            aria-label={t('prev_day')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-muted hover:text-foreground active:scale-[0.95]"
          >
            <ChevronLeft size={18} strokeWidth={1.5} />
          </button>

          <label className="relative inline-flex cursor-pointer items-center rounded-full px-3 py-1.5 text-[15px] font-medium text-foreground transition-colors duration-120 hover:bg-muted">
            <span>{formatDayHeading(currentDate, i18n.language)}</span>
            <input
              type="date"
              value={currentDate}
              onChange={(e) => pickDate(e.target.value)}
              aria-label={t('date')}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>

          <button
            onClick={() => stepDate(1)}
            aria-label={t('next_day')}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-muted hover:text-foreground active:scale-[0.95]"
          >
            <ChevronRight size={18} strokeWidth={1.5} />
          </button>
        </div>

        {!isToday && (
          <button
            onClick={() => pickDate(todayStr)}
            className="rounded-full bg-muted px-3 py-1 text-[12px] font-medium text-foreground transition-all duration-120 hover:bg-muted/80 active:scale-[0.97]"
          >
            {t('today')}
          </button>
        )}
      </div>

      <div
        key={currentDate}
        style={{ '--dx': `${slideDir * 8}px` } as CSSProperties}
        className={slideDir !== 0 ? 'animate-slide-x' : undefined}
      >
        <section className="pt-2 pb-6">
          <p className="text-[12px] text-muted-foreground">
            {t(captionKey)} · {t('records_count', { count: records?.length ?? 0 })}
          </p>
          <div
            className={`mt-2 text-[44px] font-medium leading-none tracking-[-0.03em] tabular-nums ${
              type === 'income' ? 'text-income' : 'text-foreground'
            }`}
          >
            <AnimatedMoney value={total} />
          </div>
          <CategoryBreakdown items={categoryBreakdown} type={type} />
        </section>

        <section className="border-t border-border pt-2">
          {records && !records.length ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
              <EmptyIcon className="mb-3 h-9 w-9 opacity-30" strokeWidth={1.25} />
              <p className="text-[14px]">{t('no_records')}</p>
              <p className="mt-1 text-[12px] opacity-70">{t('add_first_record')}</p>
            </div>
          ) : (
            <SortableRecordList
              records={records || []}
              categories={categories || []}
              type={type}
              date={currentDate}
              highlightId={lastAddedId}
              onEdit={openEdit}
              onDelete={setDeleteId}
            />
          )}
        </section>
      </div>

      {deleteId !== null && (
        <ConfirmModal
          message={t('confirm_delete')}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  );
}
