import { decrypt, type RecordItem, type Category } from './db';

export interface CategoryBreakdownItem {
  id: number;
  name: string;
  icon?: string;
  amount: number;
  percentage: number;
}

export function buildCategoryBreakdown(
  totals: Map<number, number>,
  total: number,
  categoryMap: Map<number, Category>,
  unknownLabel = '未知'
): CategoryBreakdownItem[] {
  if (!totals.size) return [];
  const items: CategoryBreakdownItem[] = [];
  for (const [id, amount] of totals) {
    const category = categoryMap.get(id);
    items.push({
      id,
      name: category ? decrypt(category.name) : unknownLabel,
      icon: category?.icon,
      amount,
      percentage: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
    });
  }
  return items.sort((a, b) => b.amount - a.amount);
}

export function aggregateByCategory(
  records: RecordItem[],
  categories: Category[],
  unknownLabel = '未知'
): CategoryBreakdownItem[] {
  if (!records.length) return [];

  const totals = new Map<number, number>();
  let total = 0;
  for (let i = 0; i < records.length; i++) {
    const amount = parseFloat(decrypt(records[i].amount) || '0');
    if (amount > 0) {
      const cid = records[i].categoryId;
      totals.set(cid, (totals.get(cid) ?? 0) + amount);
      total += amount;
    }
  }

  const categoryMap = new Map<number, Category>();
  for (let i = 0; i < categories.length; i++) {
    const id = categories[i].id;
    if (id !== undefined) categoryMap.set(id, categories[i]);
  }

  return buildCategoryBreakdown(totals, total, categoryMap, unknownLabel);
}
