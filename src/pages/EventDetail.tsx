import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, decrypt, RecordItem } from '../lib/db';
import { aggregateByCategory } from '../lib/reportHelpers';
import CategoryBreakdown from '../components/CategoryBreakdown';
import { ArrowLeft, Plus, Pencil, ArrowUpDown } from 'lucide-react';
import AddRecordModal from '../components/AddRecordModal';

type SortOption = 'timestamp-desc' | 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

export default function EventDetail() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const eventId = Number(id);
  const [activeModal, setActiveModal] = useState<'add' | 'edit' | null>(null);
  const [editingRecord, setEditingRecord] = useState<RecordItem | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('timestamp-desc');

  const event = useLiveQuery(() => db.events.get(eventId), [eventId]);

  const records = useLiveQuery(
    () => db.records.where('eventId').equals(eventId).toArray(),
    [eventId]
  );

  const categories = useLiveQuery(() => db.categories.toArray(), []);

  const sortedRecords = records
    ? [...records].sort((a, b) => {
        switch (sortBy) {
          case 'date-desc':
            return b.date.localeCompare(a.date) || b.timestamp - a.timestamp;
          case 'date-asc':
            return a.date.localeCompare(b.date) || a.timestamp - b.timestamp;
          case 'amount-desc':
            return parseFloat(decrypt(b.amount) || '0') - parseFloat(decrypt(a.amount) || '0');
          case 'amount-asc':
            return parseFloat(decrypt(a.amount) || '0') - parseFloat(decrypt(b.amount) || '0');
          case 'timestamp-desc':
          default:
            return b.timestamp - a.timestamp;
        }
      })
    : [];

  if (!event) return <div className="flex items-center justify-center py-12 text-muted-foreground">{t('loading')}</div>;

  const totalExpense = records?.filter(r => r.type === 'expense')
    .reduce((sum, r) => sum + parseFloat(decrypt(r.amount) || '0'), 0) || 0;

  const totalIncome = records?.filter(r => r.type === 'income')
    .reduce((sum, r) => sum + parseFloat(decrypt(r.amount) || '0'), 0) || 0;

  const expenseCategories = categories?.filter(c => c.type === 'expense') || [];
  const incomeCategories = categories?.filter(c => c.type === 'income') || [];
  const expenseBreakdown = aggregateByCategory(records?.filter(r => r.type === 'expense') || [], expenseCategories);
  const incomeBreakdown = aggregateByCategory(records?.filter(r => r.type === 'income') || [], incomeCategories);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/events" className="rounded-full p-2 transition-colors hover:bg-muted">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{decrypt(event.name)}</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {event.startDate} ~ {event.endDate}
            </p>
          </div>
        </div>
        <button
          onClick={() => { setEditingRecord(null); setActiveModal('add'); }}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:shadow-md"
        >
          <Plus size={16} />
          {t('add_record')}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-l-4 border-l-destructive bg-card p-5 shadow-sm">
          <h3 className="text-sm font-medium text-muted-foreground">{t('event_total_expense')}</h3>
          <div className="mt-2 text-2xl font-bold text-destructive tabular-nums">¥ {totalExpense.toFixed(2)}</div>
          <CategoryBreakdown items={expenseBreakdown} type="expense" />
        </div>
        <div className="rounded-xl border border-l-4 border-l-income bg-card p-5 shadow-sm">
          <h3 className="text-sm font-medium text-muted-foreground">{t('event_total_income')}</h3>
          <div className="mt-2 text-2xl font-bold text-income tabular-nums">¥ {totalIncome.toFixed(2)}</div>
          <CategoryBreakdown items={incomeBreakdown} type="income" />
        </div>
      </div>

      <div className="rounded-xl border bg-card shadow-sm">
        <div className="flex items-center justify-between p-5">
          <h3 className="text-lg font-semibold">{t('record_details')}</h3>
          <div className="flex items-center gap-2">
            <ArrowUpDown size={16} className="text-muted-foreground" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-lg border border-input bg-transparent px-2 py-1 text-sm transition-colors focus:border-primary focus:outline-none"
            >
              <option value="timestamp-desc">{t('sort_default')}</option>
              <option value="date-desc">{t('sort_date_desc')}</option>
              <option value="date-asc">{t('sort_date_asc')}</option>
              <option value="amount-desc">{t('sort_amount_desc')}</option>
              <option value="amount-asc">{t('sort_amount_asc')}</option>
            </select>
          </div>
        </div>
        <div className="px-5 pb-5 pt-0">
          {sortedRecords.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground text-sm">{t('no_records')}</div>
          ) : (
            <div className="space-y-1">
              {sortedRecords.map(record => {
                const category = categories?.find(c => c.id === record.categoryId);
                const isExpense = record.type === 'expense';
                return (
                  <div key={record.id} className="flex items-center justify-between rounded-lg py-2.5 px-2 transition-colors hover:bg-muted/40">
                    <div>
                      <p className="text-sm font-medium">{category ? decrypt(category.name) : t('unknown')}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {record.date} {decrypt(record.note) && `· ${decrypt(record.note)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`text-sm font-bold tabular-nums ${isExpense ? 'text-destructive' : 'text-income'}`}>
                        {isExpense ? '-' : '+'}¥{decrypt(record.amount)}
                      </div>
                      <button
                        onClick={() => { setEditingRecord(record); setActiveModal('edit'); }}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                      >
                        <Pencil size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {activeModal === 'add' && (
        <AddRecordModal
          onClose={() => setActiveModal(null)}
          defaultEventId={eventId}
          dateRange={{ start: event.startDate, end: event.endDate }}
        />
      )}
      {activeModal === 'edit' && editingRecord && (
        <AddRecordModal
          onClose={() => { setActiveModal(null); setEditingRecord(null); }}
          defaultEventId={eventId}
          dateRange={{ start: event.startDate, end: event.endDate }}
          record={editingRecord}
        />
      )}
    </div>
  );
}
