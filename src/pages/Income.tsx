import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, decrypt } from '../lib/db';
import { format, parseISO } from 'date-fns';
import { zhCN, enUS } from 'date-fns/locale';
import { Banknote, TrendingUp } from 'lucide-react';
import { useRecordModal } from '../lib/recordModalContext';
import { aggregateByCategory } from '../lib/reportHelpers';
import CategoryBreakdown from '../components/CategoryBreakdown';
import SortableRecordList from '../components/SortableRecordList';
import ConfirmModal from '../components/ConfirmModal';

export default function Income() {
  const { t, i18n } = useTranslation();
  const { openEdit } = useRecordModal();
  const dateLocale = i18n.language === 'zh' ? zhCN : enUS;

  const [currentDate, setCurrentDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const categories = useLiveQuery(() => db.categories.where('type').equals('income').toArray(), []);

  const records = useLiveQuery(
    () => db.records
      .where('[type+date]')
      .equals(['income', currentDate])
      .sortBy('order'),
    [currentDate]
  );

  const handleDelete = (id: number) => {
    setDeleteId(id);
  };

  const confirmDelete = async () => {
    if (deleteId !== null) {
      await db.records.delete(deleteId);
      setDeleteId(null);
    }
  };

  const totalIncome = records?.reduce((sum, record) => sum + parseFloat(decrypt(record.amount) || '0'), 0) || 0;
  const categoryBreakdown = aggregateByCategory(records || [], categories || []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{t('income')}</h1>
        <input
          type="date"
          value={currentDate}
          onChange={(e) => setCurrentDate(e.target.value)}
          className="w-full rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm shadow-sm transition-colors focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:w-auto sm:min-w-[170px]"
        />
      </div>

      <div className="rounded-xl border border-l-4 border-l-income bg-card text-card-foreground shadow-sm transition-shadow hover:shadow-md">
        <div className="p-6 flex flex-row items-center justify-between pb-2">
          <h3 className="text-sm font-medium text-muted-foreground">{t('total_income')}</h3>
          <Banknote className="h-5 w-5 text-income/60" />
        </div>
        <div className="px-6 pb-6 pt-0">
          <div className="text-3xl font-bold text-income tabular-nums tracking-tight">¥ {totalIncome.toFixed(2)}</div>
          <CategoryBreakdown items={categoryBreakdown} type="income" />
        </div>
      </div>

      <div className="rounded-xl border bg-card text-card-foreground shadow-sm">
        <div className="p-6">
          <h3 className="text-lg font-semibold leading-none tracking-tight">
            {format(parseISO(currentDate), 'PP', { locale: dateLocale })}
          </h3>
        </div>
        <div className="px-6 pb-6 pt-0">
          {records?.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <TrendingUp className="mb-3 h-12 w-12 opacity-30" />
              <p className="text-sm">{t('no_records')}</p>
              <p className="text-xs mt-1 opacity-70">{t('add_first_record')}</p>
            </div>
          ) : (
            <SortableRecordList
              records={records || []}
              categories={categories || []}
              type="income"
              date={currentDate}
              onEdit={openEdit}
              onDelete={handleDelete}
            />
          )}
        </div>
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
