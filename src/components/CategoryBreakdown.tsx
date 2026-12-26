import { Wallet, Banknote, Utensils, Home, Car, Coffee, Gamepad2, ShoppingBag, Briefcase, Gift, PiggyBank, TrendingUp } from 'lucide-react';
import type { CategoryBreakdownItem } from '../lib/reportHelpers';

const expenseIcons: Record<string, React.ElementType> = {
  Wallet, Utensils, Home, Car, Coffee, Gamepad2, ShoppingBag
};

const incomeIcons: Record<string, React.ElementType> = {
  Banknote, Briefcase, Gift, PiggyBank, TrendingUp
};

const chartColors = [
  'bg-chart-1',
  'bg-chart-2',
  'bg-chart-3',
  'bg-chart-4',
  'bg-chart-5',
];

interface CategoryBreakdownProps {
  items: CategoryBreakdownItem[];
  type: 'expense' | 'income';
}

export default function CategoryBreakdown({ items, type }: CategoryBreakdownProps) {
  if (items.length === 0) return null;

  const icons = type === 'expense' ? expenseIcons : incomeIcons;
  const amountClass = type === 'expense' ? 'text-destructive' : 'text-income';

  return (
    <div className="mt-4 space-y-3">
      {items.map((item, index) => {
        const Icon = icons[item.icon || ''] || (type === 'income' ? Banknote : Wallet);
        const barColor = chartColors[index % chartColors.length];
        return (
          <div key={item.id} className="group">
            <div className="flex items-center justify-between text-sm mb-1.5">
              <div className="flex items-center gap-2">
                <Icon size={14} className="text-muted-foreground" />
                <span className="text-foreground/80">{item.name}</span>
              </div>
              <div className={`font-medium tabular-nums ${amountClass}`}>
                ¥{item.amount.toFixed(2)} ({item.percentage}%)
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                style={{ width: `${Math.min(item.percentage, 100)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
