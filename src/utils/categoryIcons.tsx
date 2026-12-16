import {
  Banknote,
  BookOpen,
  Briefcase,
  Bus,
  Film,
  Gift,
  HeartPulse,
  MoreHorizontal,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react';
import { LiquidGlassIcon, type LiquidGlassIconTone } from '../components/LiquidGlassIcon';
import type { TransactionCategory } from '../types/finance';

interface CategoryVisual {
  icon: typeof Wallet;
  tone: LiquidGlassIconTone;
}

const CATEGORY_VISUALS: Record<TransactionCategory, CategoryVisual> = {
  'Pocket Money': {
    icon: Wallet,
    tone: 'sage',
  },
  Salary: {
    icon: Banknote,
    tone: 'sage',
  },
  Gift: {
    icon: Gift,
    tone: 'sage',
  },
  Business: {
    icon: Briefcase,
    tone: 'sage',
  },
  'Other Income': {
    icon: TrendingUp,
    tone: 'sage',
  },
  Food: {
    icon: Utensils,
    tone: 'coral',
  },
  Travel: {
    icon: Bus,
    tone: 'coral',
  },
  Shopping: {
    icon: ShoppingBag,
    tone: 'champagne',
  },
  Education: {
    icon: BookOpen,
    tone: 'champagne',
  },
  Entertainment: {
    icon: Film,
    tone: 'coral',
  },
  Bills: {
    icon: Receipt,
    tone: 'champagne',
  },
  Health: {
    icon: HeartPulse,
    tone: 'rose',
  },
  'Other Expense': {
    icon: MoreHorizontal,
    tone: 'coral',
  },
};

export function CategoryIcon({
  category,
  size = 'md',
}: {
  category: TransactionCategory;
  size?: 'sm' | 'md';
}) {
  const visual = CATEGORY_VISUALS[category] ?? CATEGORY_VISUALS['Other Expense'];

  return (
    <LiquidGlassIcon
      icon={visual.icon}
      tone={visual.tone}
      size={size}
      shape="rounded"
      interactive
    />
  );
}
