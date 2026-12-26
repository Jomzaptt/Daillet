import type { ElementType } from 'react';
import {
  Wallet,
  Banknote,
  Utensils,
  Home,
  Car,
  Coffee,
  Gamepad2,
  ShoppingBag,
  Briefcase,
  Gift,
  PiggyBank,
  TrendingUp,
} from 'lucide-react';
import type { EntryType } from './db';

export interface CategoryColor {
  solid: string;
  soft: string;
  text: string;
  onSolid: string;
  cssVar: string;
}

const PALETTE: readonly CategoryColor[] = [
  { solid: 'bg-chart-1', soft: 'bg-chart-1/15', text: 'text-chart-1', onSolid: 'text-white', cssVar: 'hsl(var(--chart-1))' },
  { solid: 'bg-chart-2', soft: 'bg-chart-2/15', text: 'text-chart-2', onSolid: 'text-neutral-950', cssVar: 'hsl(var(--chart-2))' },
  { solid: 'bg-chart-3', soft: 'bg-chart-3/15', text: 'text-chart-3', onSolid: 'text-white dark:text-neutral-950', cssVar: 'hsl(var(--chart-3))' },
  { solid: 'bg-chart-4', soft: 'bg-chart-4/15', text: 'text-chart-4', onSolid: 'text-white', cssVar: 'hsl(var(--chart-4))' },
  { solid: 'bg-chart-5', soft: 'bg-chart-5/15', text: 'text-chart-5', onSolid: 'text-white dark:text-neutral-950', cssVar: 'hsl(var(--chart-5))' },
  { solid: 'bg-chart-6', soft: 'bg-chart-6/15', text: 'text-chart-6', onSolid: 'text-white', cssVar: 'hsl(var(--chart-6))' },
  { solid: 'bg-chart-7', soft: 'bg-chart-7/15', text: 'text-chart-7', onSolid: 'text-neutral-950', cssVar: 'hsl(var(--chart-7))' },
  { solid: 'bg-chart-8', soft: 'bg-chart-8/15', text: 'text-chart-8', onSolid: 'text-white dark:text-neutral-950', cssVar: 'hsl(var(--chart-8))' },
];

const EXPENSE_ICONS: Record<string, ElementType> = {
  Wallet,
  Utensils,
  Home,
  Car,
  Coffee,
  Gamepad2,
  ShoppingBag,
};

const INCOME_ICONS: Record<string, ElementType> = {
  Banknote,
  Briefcase,
  Gift,
  PiggyBank,
  TrendingUp,
};

export function getCategoryColor(id?: number): CategoryColor {
  const index = Math.abs(id ?? 0) % PALETTE.length;
  return PALETTE[index];
}

export function getCategoryIcon(iconName: string | undefined, type: EntryType): ElementType {
  if (type === 'income') {
    return (iconName && INCOME_ICONS[iconName]) || Banknote;
  }
  return (iconName && EXPENSE_ICONS[iconName]) || Wallet;
}
