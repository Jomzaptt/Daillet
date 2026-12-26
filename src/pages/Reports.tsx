import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, decrypt } from '../lib/db';
import { aggregateByCategory } from '../lib/reportHelpers';
import CategoryBreakdown from '../components/CategoryBreakdown';
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, eachDayOfInterval, eachMonthOfInterval } from 'date-fns';
import { zhCN, enUS } from 'date-fns/locale';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

export default function Reports() {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === 'zh' ? zhCN : enUS;
  const [reportType, setReportType] = useState<'week' | 'month' | 'year'>('month');
  const [dataType, setDataType] = useState<'expense' | 'income'>('expense');

  const records = useLiveQuery(() => db.records.where('type').equals(dataType).toArray(), [dataType]);
  const categories = useLiveQuery(() => db.categories.where('type').equals(dataType).toArray(), [dataType]);

  if (!records || !categories) return null;

  const now = new Date();
  let startDate: Date, endDate: Date;

  if (reportType === 'week') {
    startDate = startOfWeek(now, { locale: dateLocale });
    endDate = endOfWeek(now, { locale: dateLocale });
  } else if (reportType === 'month') {
    startDate = startOfMonth(now);
    endDate = endOfMonth(now);
  } else {
    startDate = startOfYear(now);
    endDate = endOfYear(now);
  }

  const filteredRecords = records.filter(r => {
    const d = new Date(r.date);
    return d >= startDate && d <= endDate;
  });

  const total = filteredRecords.reduce((sum, r) => sum + parseFloat(decrypt(r.amount) || '0'), 0);

  const categoryBreakdown = aggregateByCategory(filteredRecords, categories);
  const pieData = categoryBreakdown.map(item => ({
    name: item.name,
    value: item.amount
  }));

  const totalLabel = dataType === 'expense' ? t('total_report_expense') : t('total_report_income');
  const ratioLabel = dataType === 'expense' ? t('expense_ratio') : t('income_ratio');
  const trendLabel = dataType === 'expense' ? t('expense_trend') : t('income_trend');
  const totalColorClass = dataType === 'expense' ? 'text-destructive' : 'text-income';
  const borderClass = dataType === 'expense' ? 'border-l-destructive' : 'border-l-income';

  type TrendItem = { date: string; amount: number };
  let trendData: TrendItem[] = [];
  if (reportType === 'week' || reportType === 'month') {
    const days = eachDayOfInterval({ start: startDate, end: endDate });
    trendData = days.map(day => {
      const dateStr = format(day, 'yyyy-MM-dd');
      const dayTotal = filteredRecords
        .filter(r => r.date === dateStr)
        .reduce((sum, r) => sum + parseFloat(decrypt(r.amount) || '0'), 0);
      return {
        date: format(day, 'MM-dd'),
        amount: dayTotal
      };
    });
  } else {
    const months = eachMonthOfInterval({ start: startDate, end: endDate });
    trendData = months.map(month => {
      const monthStr = format(month, 'yyyy-MM');
      const monthTotal = filteredRecords
        .filter(r => r.date.startsWith(monthStr))
        .reduce((sum, r) => sum + parseFloat(decrypt(r.amount) || '0'), 0);
      return {
        date: format(month, 'MM月', { locale: dateLocale }),
        amount: monthTotal
      };
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{t('reports')}</h1>
        <div className="flex gap-2">
          <div className="flex rounded-lg bg-muted p-1">
            {(['expense', 'income'] as const).map(dt => (
              <button
                key={dt}
                onClick={() => setDataType(dt)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                  dataType === dt ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {dt === 'expense' ? t('expenses') : t('income')}
              </button>
            ))}
          </div>
          <div className="flex rounded-lg bg-muted p-1">
            {(['week', 'month', 'year'] as const).map(type => (
              <button
                key={type}
                onClick={() => setReportType(type)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                  reportType === type ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {type === 'week' ? t('week_report') : type === 'month' ? t('month_report') : t('year_report')}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={`rounded-xl border border-l-4 ${borderClass} bg-card text-card-foreground shadow-sm`}>
        <div className="p-6 flex flex-row items-center justify-between pb-2">
          <h3 className="text-sm font-medium text-muted-foreground">{totalLabel}</h3>
        </div>
        <div className="px-6 pb-6 pt-0">
          <div className={`text-3xl font-bold ${totalColorClass} tabular-nums tracking-tight`}>¥ {total.toFixed(2)}</div>
          <p className="text-xs text-muted-foreground mt-1">
            {format(startDate, 'PP', { locale: dateLocale })} - {format(endDate, 'PP', { locale: dateLocale })}
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md">
          <h3 className="text-lg font-semibold mb-4">{ratioLabel}</h3>
          <div className="h-64">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                    labelLine={false}
                    strokeWidth={0}
                  >
                    {pieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => `¥${value.toFixed(2)}`}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid hsl(var(--border))',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                      fontSize: '13px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                {t('no_data')}
              </div>
            )}
          </div>
          <CategoryBreakdown items={categoryBreakdown} type={dataType} />
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md">
          <h3 className="text-lg font-semibold mb-4">{trendLabel}</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={v => `¥${v}`} tick={{ fontSize: 12 }} />
                <Tooltip
                  cursor={{ fill: 'hsl(var(--muted))' }}
                  formatter={(value: number) => `¥${value.toFixed(2)}`}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid hsl(var(--border))',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                    fontSize: '13px',
                  }}
                />
                <Bar dataKey="amount" fill={dataType === 'expense' ? 'hsl(var(--destructive))' : 'hsl(var(--income))'} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
