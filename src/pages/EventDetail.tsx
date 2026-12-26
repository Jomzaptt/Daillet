import { useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Plus, Pencil, Trash2, ArrowUpDown } from 'lucide-react';
import { db, decrypt, type RecordItem, type Category } from '../lib/db';
import { buildCategoryBreakdown } from '../lib/reportHelpers';
import { getCategoryColor, getCategoryIcon } from '../lib/categoryColor';
import { formatDateRange, formatMoney } from '../lib/format';
import { useFlashId } from '../lib/useClosable';
import { AnimatedMoney } from '../components/Primitives';
import CategoryBreakdown from '../components/CategoryBreakdown';
import ConfirmModal from '../components/ConfirmModal';
import AddRecordModal from '../components/AddRecordModal';

type SortOption = 'timestamp-desc' | 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

interface DecryptedRow {
  raw: RecordItem;
  amount: number;
  note: string;
}

const SORT_FNS: Record<SortOption, (a: DecryptedRow, b: DecryptedRow) => number> = {
  'timestamp-desc': (a, b) => b.raw.timestamp - a.raw.timestamp,
  'date-desc': (a, b) => b.raw.date.localeCompare(a.raw.date) || b.raw.timestamp - a.raw.timestamp,
  'date-asc': (a, b) => a.raw.date.localeCompare(b.raw.date) || a.raw.timestamp - b.raw.timestamp,
  'amount-desc': (a, b) => b.amount - a.amount,
  'amount-asc': (a, b) => a.amount - b.amount,
};

export default function EventDetail() {
  const { t, i18n } = useTranslation();
  const eventId = Number(useParams<{ id: string }>().id);
  const [modal, setModal] = useState<{ mode: 'add' } | { mode: 'edit'; record: RecordItem } | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('timestamp-desc');
  const { flashId, triggerFlash } = useFlashId();

  const event = useLiveQuery(
    () => (Number.isFinite(eventId) ? db.events.get(eventId).then((e) => e ?? null) : null),
    [eventId]
  );
  const records = useLiveQuery(
    () => (Number.isFinite(eventId) ? db.records.where('eventId').equals(eventId).toArray() : []),
    [eventId]
  );
  const categories = useLiveQuery(() => db.categories.toArray(), []);

  const unknownLabel = t('unknown');
  const { categoryMap, rows, totalExpense, totalIncome, expenseBreakdown, incomeBreakdown } = useMemo(() => {
    const map = new Map<number, Category>();
    for (const cat of categories || []) {
      if (cat.id !== undefined) map.set(cat.id, cat);
    }

    const expTotals = new Map<number, number>();
    const incTotals = new Map<number, number>();
    const list: DecryptedRow[] = new Array(records?.length ?? 0);
    let expSum = 0;
    let incSum = 0;

    for (let i = 0; i < (records?.length ?? 0); i++) {
      const r = records![i];
      const amount = parseFloat(decrypt(r.amount) || '0');
      list[i] = { raw: r, amount, note: decrypt(r.note) };
      if (r.type === 'expense') {
        expSum += amount;
        if (amount > 0) expTotals.set(r.categoryId, (expTotals.get(r.categoryId) ?? 0) + amount);
      } else {
        incSum += amount;
        if (amount > 0) incTotals.set(r.categoryId, (incTotals.get(r.categoryId) ?? 0) + amount);
      }
    }

    list.sort(SORT_FNS[sortBy]);
    return {
      categoryMap: map,
      rows: list,
      totalExpense: expSum,
      totalIncome: incSum,
      expenseBreakdown: buildCategoryBreakdown(expTotals, expSum, map, unknownLabel),
      incomeBreakdown: buildCategoryBreakdown(incTotals, incSum, map, unknownLabel),
    };
  }, [records, categories, sortBy, unknownLabel]);

  if (event === undefined) {
    return (
      <div className="flex items-center justify-center py-12 text-[13px] text-muted-foreground">
        {t('loading')}
      </div>
    );
  }

  if (event === null) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-[14px] text-muted-foreground">{t('no_data')}</p>
        <Link to="/events" className="inline-flex items-center gap-1.5 text-[14px] text-primary hover:underline">
          <ArrowLeft size={16} strokeWidth={1.5} />
          {t('events')}
        </Link>
      </div>
    );
  }

  const confirmDelete = async () => {
    if (deleteId === null) return;
    await db.records.delete(deleteId);
    setDeleteId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/events"
            aria-label={t('back')}
            className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors duration-120 hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft size={18} strokeWidth={1.5} />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-[20px] font-medium text-foreground">{decrypt(event.name)}</h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              {formatDateRange(event.startDate, event.endDate, i18n.language)}
            </p>
          </div>
        </div>
        <button
          onClick={() => setModal({ mode: 'add' })}
          className="flex flex-shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-[14px] font-medium text-primary-foreground transition-all duration-120 hover:bg-primary/90 active:scale-[0.98]"
        >
          <Plus size={16} strokeWidth={1.75} />
          {t('add_record')}
        </button>
      </div>

      <div className="grid gap-6 border-b border-border pb-6 sm:grid-cols-2">
        <div>
          <p className="text-[12px] text-muted-foreground">{t('event_total_expense')}</p>
          <div className="mt-1.5 text-[32px] font-medium leading-none tracking-[-0.03em] tabular-nums text-foreground">
            <AnimatedMoney
              value={totalExpense}
              symbolClassName="mr-1 align-[0.3em] text-[0.5em] font-normal text-muted-foreground"
            />
          </div>
          <CategoryBreakdown items={expenseBreakdown} type="expense" />
        </div>
        <div>
          <p className="text-[12px] text-muted-foreground">{t('event_total_income')}</p>
          <div className="mt-1.5 text-[32px] font-medium leading-none tracking-[-0.03em] tabular-nums text-income">
            <AnimatedMoney
              value={totalIncome}
              symbolClassName="mr-1 align-[0.3em] text-[0.5em] font-normal text-muted-foreground"
            />
          </div>
          <CategoryBreakdown items={incomeBreakdown} type="income" />
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-[15px] font-medium text-foreground">{t('record_details')}</h2>
          <div className="flex items-center gap-1.5">
            <ArrowUpDown size={14} strokeWidth={1.5} className="text-muted-foreground" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label={t('record_details')}
              className="rounded-xl border border-input bg-background px-2.5 py-1 text-[13px] text-foreground transition-colors duration-120 focus:border-primary focus:outline-none"
            >
              <option value="timestamp-desc">{t('sort_default')}</option>
              <option value="date-desc">{t('sort_date_desc')}</option>
              <option value="date-asc">{t('sort_date_asc')}</option>
              <option value="amount-desc">{t('sort_amount_desc')}</option>
              <option value="amount-asc">{t('sort_amount_asc')}</option>
            </select>
          </div>
        </div>

        {!rows.length ? (
          <div className="py-12 text-center text-[14px] text-muted-foreground">{t('no_records')}</div>
        ) : (
          <div className="divide-y divide-border">
            {rows.map(({ raw, amount, note }) => {
              const isExpense = raw.type === 'expense';
              const category = categoryMap.get(raw.categoryId);
              const Icon = getCategoryIcon(category?.icon, raw.type);
              const color = getCategoryColor(raw.categoryId);
              return (
                <div
                  key={raw.id}
                  className={`flex items-center gap-3 py-3 ${raw.id === flashId ? 'animate-row-flash rounded-xl' : ''}`}
                >
                  <div
                    className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${color.soft} ${color.text}`}
                  >
                    <Icon size={18} strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium leading-snug text-foreground">
                      {category ? decrypt(category.name) : unknownLabel}
                    </p>
                    <p className="truncate text-[13px] leading-snug text-muted-foreground">
                      {raw.date}
                      {note ? ` · ${note}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-0.5">
                    <span
                      className={`mr-1 text-[15px] font-medium tabular-nums ${
                        isExpense ? 'text-foreground' : 'text-income'
                      }`}
                    >
                      {isExpense ? '−' : '+'}¥{formatMoney(amount)}
                    </span>
                    <button
                      onClick={() => setModal({ mode: 'edit', record: raw })}
                      aria-label={t('edit')}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-muted hover:text-primary active:scale-[0.95]"
                    >
                      <Pencil size={15} strokeWidth={1.5} />
                    </button>
                    <button
                      onClick={() => setDeleteId(raw.id!)}
                      aria-label={t('delete')}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-destructive/10 hover:text-destructive active:scale-[0.95]"
                    >
                      <Trash2 size={15} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {modal && (
        <AddRecordModal
          onClose={() => setModal(null)}
          onSaved={modal.mode === 'add' ? triggerFlash : undefined}
          defaultEventId={modal.mode === 'add' ? eventId : undefined}
          dateRange={modal.mode === 'add' ? { start: event.startDate, end: event.endDate } : undefined}
          record={modal.mode === 'edit' ? modal.record : undefined}
        />
      )}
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
