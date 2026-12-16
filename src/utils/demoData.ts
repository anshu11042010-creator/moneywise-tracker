import type { AppSettings, SavingsGoal, Transaction } from '../types/finance';
import { getTodayLocalDate, shiftLocalDate } from './date';

export function createDemoTransactions(): Transaction[] {
  const today = getTodayLocalDate();
  const d1 = shiftLocalDate(today, -1);
  const d2 = shiftLocalDate(today, -2);
  const d3 = shiftLocalDate(today, -3);
  const d4 = shiftLocalDate(today, -4);

  return [
    {
      id: 'demo-tx-1',
      date: d4,
      type: 'income',
      category: 'Pocket Money',
      amount: 2000,
      note: 'Monthly allowance from parents (Demo)',
      isDemo: true,
      createdAt: `${d4}T09:00:00`,
    },
    {
      id: 'demo-tx-2',
      date: d3,
      type: 'expense',
      category: 'Food',
      amount: 250,
      note: 'Campus cafe lunch & snacks (Demo)',
      isDemo: true,
      createdAt: `${d3}T13:20:00`,
    },
    {
      id: 'demo-tx-3',
      date: d3,
      type: 'expense',
      category: 'Travel',
      amount: 150,
      note: 'Metro & auto commute pass (Demo)',
      isDemo: true,
      createdAt: `${d3}T18:10:00`,
    },
    {
      id: 'demo-tx-4',
      date: d2,
      type: 'expense',
      category: 'Shopping',
      amount: 400,
      note: 'Notebook & desk accessories (Demo)',
      isDemo: true,
      createdAt: `${d2}T16:45:00`,
    },
    {
      id: 'demo-tx-5',
      date: d1,
      type: 'expense',
      category: 'Education',
      amount: 200,
      note: 'Course reference & printouts (Demo)',
      isDemo: true,
      createdAt: `${d1}T11:30:00`,
    },
  ];
}

export function createDemoGoals(): SavingsGoal[] {
  const today = getTodayLocalDate();
  return [
    {
      id: 'demo-goal-1',
      name: "Kabir's Headphones Fund",
      targetAmount: 2500,
      allocatedAmount: 500,
      targetDate: shiftLocalDate(today, 25),
      createdAt: shiftLocalDate(today, -4),
      isDemo: true,
    },
  ];
}

export const DEFAULT_DEMO_SETTINGS: AppSettings = {
  monthlyBudget: 3000,
  currencyDisplay: 'INR_IN',
  theme: 'dark',
};
