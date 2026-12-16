export type TransactionType = 'income' | 'expense';

export const INCOME_CATEGORIES = [
  'Pocket Money',
  'Salary',
  'Gift',
  'Business',
  'Other Income',
] as const;

export const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Education',
  'Entertainment',
  'Bills',
  'Health',
  'Other Expense',
] as const;

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type TransactionCategory = IncomeCategory | ExpenseCategory;

export interface Transaction {
  id: string;
  date: string; // Local YYYY-MM-DD
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  note: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  allocatedAmount: number;
  targetDate: string; // Local YYYY-MM-DD
  createdAt: string;
  isDemo?: boolean;
}

export type CurrencyDisplay = 'INR_IN' | 'INR_INTL' | 'INR_CODE';
export type ThemeMode = 'dark' | 'light';

export interface AppSettings {
  monthlyBudget: number;
  currencyDisplay: CurrencyDisplay;
  theme: ThemeMode;
}

export type NavTab =
  | 'dashboard'
  | 'transactions'
  | 'goals'
  | 'analytics'
  | 'coach'
  | 'settings';

export type AlertSeverity = 'info' | 'success' | 'warning' | 'danger';

export interface SmartAlert {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  category: 'budget' | 'goal' | 'spending' | 'activity';
}

export interface CoachRecommendation {
  id: string;
  title: string;
  message: string;
  actionHint: string;
  tone: 'positive' | 'nudge' | 'caution';
}

export interface StreakDayStatus {
  date: string;
  label: string;
  dayNumber: string;
  hasExpense: boolean;
  hasIncome: boolean;
  isToday: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  bestStreak: number;
  todayIsNoSpend: boolean;
  encouragement: string;
  recentDays: StreakDayStatus[];
}
