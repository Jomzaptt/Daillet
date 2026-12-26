import type { CategoryBreakdownItem } from '../lib/reportHelpers';
import { getCategoryColor } from '../lib/categoryColor';
import { formatMoney } from '../lib/format';
import type { EntryType } from '../lib/db';

export default function CategoryBreakdown({
  items,
  type,
  variant = 'stacked',
}: {
  items: CategoryBreakdownItem[];
  type: EntryType;
  variant?: 'stacked' | 'list';
}) {
  if (!items.length) return null;

  if (variant === 'list') {
    const amountClass = type === 'income' ? 'text-income' : 'text-foreground';
    return (
      <div className="mt-4 divide-y divide-border">
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between py-2.5 text-[14px]">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className={`h-2.5 w-2.5 flex-shrink-0 rounded-full ${getCategoryColor(item.id).solid}`} />
              <span className="truncate text-foreground">{item.name}</span>
            </div>
            <div className="ml-3 flex flex-shrink-0 items-baseline gap-2 tabular-nums">
              <span className={`font-medium ${amountClass}`}>¥{formatMoney(item.amount)}</span>
              <span className="w-11 text-right text-[12px] text-muted-foreground">{item.percentage}%</span>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="mt-5">
      <div className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full bg-muted">
        {items.map((item) => (
          <div
            key={item.id}
            className={`h-full transition-[width] duration-280 ease-out first:rounded-l-full last:rounded-r-full ${getCategoryColor(item.id).solid}`}
            style={{ width: `${Math.min(item.percentage, 100)}%` }}
          />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px]">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${getCategoryColor(item.id).solid}`} />
            <span className="text-foreground/85">{item.name}</span>
            <span className="tabular-nums text-muted-foreground">{item.percentage}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
