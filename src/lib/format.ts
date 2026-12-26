import { format, parseISO } from 'date-fns';
import { zhCN, enUS } from 'date-fns/locale';

const moneyFormatter = new Intl.NumberFormat('zh-CN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(value: number | string): string {
  const num = typeof value === 'number' ? value : parseFloat(value);
  return moneyFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatCompactYAxis(value: number): string {
  if (!value) return '¥0';
  const abs = Math.abs(value);
  if (abs >= 10000) return `¥${Math.round(value / 1000)}k`;
  if (abs >= 1000) return `¥${Number((value / 1000).toFixed(1))}k`;
  return `¥${Math.round(value)}`;
}

export function formatDayHeading(dateStr: string, lang: string): string {
  const date = parseISO(dateStr);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  if (lang === 'zh') return format(date, sameYear ? 'M月d日 EEEE' : 'yyyy年M月d日 EEEE', { locale: zhCN });
  return format(date, sameYear ? 'EEE, MMM d' : 'MMM d, yyyy', { locale: enUS });
}

export function formatDateRange(startStr: string, endStr: string, lang: string): string {
  const start = parseISO(startStr);
  const end = parseISO(endStr);
  const sameYear = start.getFullYear() === end.getFullYear();
  const isCurrentYear = sameYear && start.getFullYear() === new Date().getFullYear();

  if (lang === 'zh') {
    return `${format(start, isCurrentYear ? 'M月d日' : 'yyyy年M月d日')} – ${format(end, sameYear ? 'M月d日' : 'yyyy年M月d日')}`;
  }
  const opt = { locale: enUS };
  return `${format(start, sameYear ? 'MMM d' : 'MMM d, yyyy', opt)} – ${format(end, isCurrentYear ? 'MMM d' : 'MMM d, yyyy', opt)}`;
}
