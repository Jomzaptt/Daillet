import { useState, useMemo, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  addMonths,
  addWeeks,
  addYears,
  eachDayOfInterval,
  eachMonthOfInterval,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
  type Locale,
} from 'date-fns';
import { zhCN, enUS } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { db, decrypt, type Category, type EntryType } from '../lib/db';
import { buildCategoryBreakdown } from '../lib/reportHelpers';
import { getCategoryColor } from '../lib/categoryColor';
import { formatCompactYAxis, formatDateRange, formatMoney } from '../lib/format';
import { AnimatedMoney, SegmentedControl } from '../components/Primitives';
import CategoryBreakdown from '../components/CategoryBreakdown';

type ReportPeriod = 'week' | 'month' | 'year';

const TOOLTIP_STYLE: CSSProperties = {
  borderRadius: '12px',
  border: '1px solid hsl(var(--border))',
  backgroundColor: 'hsl(var(--popover))',
  color: 'hsl(var(--popover-foreground))',
  boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
  fontSize: '13px',
};

const TICK_STYLE = { fontSize: 11, fill: 'hsl(var(--muted-foreground))' };
const ITEM_STYLE = { color: 'hsl(var(--popover-foreground))' };
const LABEL_STYLE = { color: 'hsl(var(--muted-foreground))', marginBottom: '2px' };

const PERIOD_RANGE: Record<ReportPeriod, (now: Date, offset: number, locale: Locale) => [Date, Date, Date]> = {
  week: (now, offset, locale) => {
    const a = addWeeks(now, offset);
    return [a, startOfWeek(a, { locale }), endOfWeek(a, { locale })];
  },
  month: (now, offset) => {
    const a = addMonths(now, offset);
    return [a, startOfMonth(a), endOfMonth(a)];
  },
  year: (now, offset) => {
    const a = addYears(now, offset);
    return [a, startOfYear(a), endOfYear(a)];
  },
};

export default function Reports() {
  const { t, i18n } = useTranslation();
  const isZh = i18n.language === 'zh';
  const dateLocale = isZh ? zhCN : enUS;
  const [reportType, setReportType] = useState<ReportPeriod>('month');
  const [dataType, setDataType] = useState<EntryType>('expense');
  const [offset, setOffset] = useState(0);
  const [slideDir, setSlideDir] = useState(0);

  const [anchor, startDate, endDate] = PERIOD_RANGE[reportType](new Date(), offset, dateLocale);
  const startStr = format(startDate, 'yyyy-MM-dd');
  const endStr = format(endDate, 'yyyy-MM-dd');

  const records = useLiveQuery(
    () =>
      db.records
        .where('[type+date]')
        .between([dataType, startStr], [dataType, endStr], true, true)
        .toArray(),
    [dataType, startStr, endStr]
  );
  const categories = useLiveQuery(() => db.categories.where('type').equals(dataType).toArray(), [dataType]);

  const unknownLabel = t('unknown');
  const { categoryBreakdown, total, trendData } = useMemo(() => {
    if (!records || !categories) return { categoryBreakdown: [], total: 0, trendData: [] };

    const catTotals = new Map<number, number>();
    const bucketTotals = new Map<string, number>();
    const isYearly = reportType === 'year';
    let sum = 0;

    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const amount = parseFloat(decrypt(r.amount) || '0');
      if (amount > 0) {
        catTotals.set(r.categoryId, (catTotals.get(r.categoryId) ?? 0) + amount);
        const key = isYearly ? r.date.slice(0, 7) : r.date;
        bucketTotals.set(key, (bucketTotals.get(key) ?? 0) + amount);
        sum += amount;
      }
    }

    const catMap = new Map<number, Category>();
    for (let i = 0; i < categories.length; i++) {
      const id = categories[i].id;
      if (id !== undefined) catMap.set(id, categories[i]);
    }

    const breakdown = buildCategoryBreakdown(catTotals, sum, catMap, unknownLabel);
    const interval = { start: parseISO(startStr), end: parseISO(endStr) };
    const trend = isYearly
      ? eachMonthOfInterval(interval).map((m) => ({
          date: format(m, isZh ? 'M月' : 'MMM', { locale: dateLocale }),
          label: format(m, isZh ? 'yyyy年M月' : 'MMM yyyy', { locale: dateLocale }),
          amount: bucketTotals.get(format(m, 'yyyy-MM')) ?? 0,
        }))
      : eachDayOfInterval(interval).map((d) => ({
          date: reportType === 'month' ? format(d, 'd') : format(d, 'M/d'),
          label: format(d, isZh ? 'M月d日' : 'MMM d', { locale: dateLocale }),
          amount: bucketTotals.get(format(d, 'yyyy-MM-dd')) ?? 0,
        }));

    return { categoryBreakdown: breakdown, total: sum, trendData: trend };
  }, [records, categories, reportType, startStr, endStr, isZh, dateLocale, unknownLabel]);

  if (!records || !categories) return null;

  const periodHeading =
    reportType === 'week'
      ? formatDateRange(startStr, endStr, i18n.language)
      : format(anchor, reportType === 'month' ? (isZh ? 'yyyy年M月' : 'MMM yyyy') : isZh ? 'yyyy年' : 'yyyy', {
          locale: dateLocale,
        });

  const isExpense = dataType === 'expense';
  const totalLabel = t(isExpense ? 'total_report_expense' : 'total_report_income');

  const stepPeriod = (delta: number) => {
    setSlideDir(delta > 0 ? 1 : -1);
    setOffset((prev) => prev + delta);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-[20px] font-medium text-foreground">{t('reports')}</h1>
          {offset !== 0 && (
            <button
              onClick={() => {
                setSlideDir(offset > 0 ? -1 : 1);
                setOffset(0);
              }}
              className="rounded-full bg-muted px-3 py-1 text-[12px] font-medium text-foreground transition-all duration-120 hover:bg-muted/80 active:scale-[0.97]"
            >
              {t('today')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <SegmentedControl
            value={dataType}
            onChange={setDataType}
            options={[
              { value: 'expense', label: t('expenses') },
              { value: 'income', label: t('income') },
            ]}
          />
          <SegmentedControl
            value={reportType}
            onChange={(next) => {
              if (next === reportType) return;
              setSlideDir(0);
              setOffset(0);
              setReportType(next);
            }}
            options={[
              { value: 'week', label: t('week_report') },
              { value: 'month', label: t('month_report') },
              { value: 'year', label: t('year_report') },
            ]}
          />
        </div>

        <div className="flex items-center justify-between border-b border-border pb-3">
          <button
            onClick={() => stepPeriod(-1)}
            aria-label={t('prev_period')}
            className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-muted hover:text-foreground active:scale-[0.95]"
          >
            <ChevronLeft size={18} strokeWidth={1.5} />
          </button>
          <span className="text-[14px] font-medium text-foreground">{periodHeading}</span>
          <button
            onClick={() => stepPeriod(1)}
            aria-label={t('next_period')}
            className="-mr-2 flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-muted hover:text-foreground active:scale-[0.95]"
          >
            <ChevronRight size={18} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div
        key={`${reportType}:${offset}`}
        style={{ '--dx': `${slideDir * 8}px` } as CSSProperties}
        className={`space-y-8 ${slideDir !== 0 ? 'animate-slide-x' : ''}`}
      >
        <section>
          <h2 className="mb-3 text-[13px] font-medium text-muted-foreground">
            {t(isExpense ? 'expense_ratio' : 'income_ratio')}
          </h2>
          <div className="relative h-60">
            {categoryBreakdown.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryBreakdown}
                    cx="50%"
                    cy="50%"
                    innerRadius={68}
                    outerRadius={92}
                    paddingAngle={3}
                    dataKey="amount"
                    nameKey="name"
                    labelLine={false}
                    strokeWidth={0}
                    animationDuration={400}
                    animationEasing="ease-out"
                  >
                    {categoryBreakdown.map((entry) => (
                      <Cell key={entry.id} fill={getCategoryColor(entry.id).cssVar} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => `¥${formatMoney(value)}`}
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={ITEM_STYLE}
                    labelStyle={LABEL_STYLE}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center">
                <div className="h-[184px] w-[184px] rounded-full border-[22px] border-muted" />
              </div>
            )}

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              <span className="text-[12px] text-muted-foreground">{totalLabel}</span>
              <span
                className={`mt-1 text-[22px] font-medium leading-tight tracking-[-0.02em] tabular-nums ${
                  isExpense ? 'text-foreground' : 'text-income'
                }`}
              >
                <AnimatedMoney
                  value={total}
                  symbolClassName="mr-0.5 text-[0.62em] font-normal text-muted-foreground"
                />
              </span>
              {!categoryBreakdown.length && (
                <span className="mt-1 text-[11px] text-muted-foreground/70">{t('no_data')}</span>
              )}
            </div>
          </div>

          <CategoryBreakdown items={categoryBreakdown} type={dataType} variant="list" />
        </section>

        <section className="border-t border-border pt-6">
          <h2 className="mb-4 text-[13px] font-medium text-muted-foreground">
            {t(isExpense ? 'expense_trend' : 'income_trend')}
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  interval={reportType === 'month' ? 'preserveStartEnd' : 0}
                  minTickGap={16}
                  tick={TICK_STYLE}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={48}
                  tickFormatter={formatCompactYAxis}
                  tick={TICK_STYLE}
                />
                <Tooltip
                  cursor={{ fill: 'hsl(var(--muted) / 0.6)' }}
                  formatter={(value: number) => [`¥${formatMoney(value)}`, totalLabel]}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={ITEM_STYLE}
                  labelStyle={LABEL_STYLE}
                />
                <Bar
                  dataKey="amount"
                  fill={isExpense ? 'hsl(var(--primary))' : 'hsl(var(--income))'}
                  radius={[4, 4, 0, 0]}
                  animationDuration={400}
                  animationEasing="ease-out"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
}
