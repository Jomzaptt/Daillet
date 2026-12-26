import { decrypt } from './db';
import type { RecordItem, Category } from './db';

export interface CategoryBreakdownItem {
  id: number;
  name: string;
  icon?: string;
  amount: number;
  percentage: number;
}

export function aggregateByCategory(
  records: RecordItem[],
  categories: Category[]
): CategoryBreakdownItem[] {
  const totals = records.reduce((acc, record) => {
    const amount = parseFloat(decrypt(record.amount) || '0');
    acc[record.categoryId] = (acc[record.categoryId] || 0) + amount;
    return acc;
  }, {} as Record<number, number>);

  const total = Object.values(totals).reduce((sum, amount) => sum + amount, 0);

  return Object.entries(totals)
    .map(([categoryId, amount]) => {
      const category = categories.find(c => c.id === Number(categoryId));
      return {
        id: Number(categoryId),
        name: category ? decrypt(category.name) : '未知',
        icon: category?.icon,
        amount,
        percentage: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0
      };
    })
    .sort((a, b) => b.amount - a.amount);
}
