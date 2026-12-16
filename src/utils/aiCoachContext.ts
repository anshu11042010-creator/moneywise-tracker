import type {
  AppSettings,
  CoachRecommendation,
  CurrencyDisplay,
  SavingsGoal,
  SmartAlert,
  StreakSummary,
  Transaction,
} from '../types/finance';
import { formatCurrency } from './currency';
import {
  formatDisplayDate,
  formatMonthLabel,
  getLocalMonthKey,
  getStartOfWeekLocal,
  getTodayLocalDate,
  isValidLocalDate,
  shiftLocalDate,
} from './date';
import {
  computeCategoryBreakdown,
  computeGoalMetrics,
  computePeriodSummary,
  roundCurrency,
  type AnalyticsDatasets,
  type BudgetSummary,
  type FinancialTotals,
} from './financeEngine';
import { computeSavingsMilestones } from './milestonesAndSimulator';

export interface CoachChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  error?: string;
  retryPrompt?: string;
}

export interface VerifiedCoachGoal {
  id: string;
  name: string;
  targetAmount: number;
  targetAmountFormatted: string;
  allocatedAmount: number;
  allocatedAmountFormatted: string;
  remainingAmount: number;
  remainingAmountFormatted: string;
  percentCompleted: number;
  daysRemaining: number;
  dailySavingsRequired: number;
  dailySavingsRequiredFormatted: string;
  targetDate: string;
  targetDateFormatted: string;
  status: 'completed' | 'overdue' | 'active';
}

export interface VerifiedCoachCategoryItem {
  category: string;
  amount: number;
  amountFormatted: string;
  sharePct: number;
}

export interface VerifiedCoachMonthComparisonCategory {
  category: string;
  currentAmount: number;
  currentAmountFormatted: string;
  previousAmount: number;
  previousAmountFormatted: string;
  deltaAmount: number;
  deltaAmountFormatted: string;
  deltaPct: number | null;
}

export interface VerifiedCoachSnapshot {
  asOfDate: string;
  asOfDateFormatted: string;
  currencyDisplay: CurrencyDisplay;
  dataFlags: {
    hasTransactions: boolean;
    hasIncome: boolean;
    isNegativeBalance: boolean;
    hasGoals: boolean;
    hasBudget: boolean;
    hasCurrentMonthTransactions: boolean;
    hasPreviousMonthExpenses: boolean;
  };
  totals: {
    totalIncome: number;
    totalIncomeFormatted: string;
    totalExpenses: number;
    totalExpensesFormatted: string;
    currentBalance: number;
    currentBalanceFormatted: string;
    totalAllocatedSavings: number;
    totalAllocatedSavingsFormatted: string;
    availableToAllocate: number;
    availableToAllocateFormatted: string;
    overAllocatedAmount: number;
    overAllocatedAmountFormatted: string;
    allTimeSavingsRatePct: number;
    transactionCount: number;
    activeGoalsCount: number;
    completedGoalsCount: number;
  };
  currentMonth: {
    monthKey: string;
    monthLabel: string;
    income: number;
    incomeFormatted: string;
    expenses: number;
    expensesFormatted: string;
    net: number;
    netFormatted: string;
    savingsRatePct: number;
    transactionCount: number;
  };
  previousMonth: {
    monthKey: string;
    monthLabel: string;
    income: number;
    incomeFormatted: string;
    expenses: number;
    expensesFormatted: string;
    net: number;
    netFormatted: string;
    savingsRatePct: number;
    expenseDeltaAmount: number;
    expenseDeltaAmountFormatted: string;
    expenseDeltaPct: number | null;
    topCategoryChanges: VerifiedCoachMonthComparisonCategory[];
  };
  weekly: {
    thisWeekStart: string;
    thisWeekExpenses: number;
    thisWeekExpensesFormatted: string;
    thisWeekIncome: number;
    thisWeekIncomeFormatted: string;
    lastWeekExpenses: number;
    lastWeekExpensesFormatted: string;
    expenseDeltaAmount: number;
    expenseDeltaAmountFormatted: string;
    expenseDeltaPct: number | null;
    topCategory: string | null;
  };
  budget: {
    monthlyBudget: number;
    monthlyBudgetFormatted: string;
    currentMonthSpent: number;
    currentMonthSpentFormatted: string;
    remainingBudget: number;
    remainingBudgetFormatted: string;
    utilizationPct: number;
    status: BudgetSummary['status'];
  };
  categorySpendingAllTime: VerifiedCoachCategoryItem[];
  categorySpendingCurrentMonth: VerifiedCoachCategoryItem[];
  savingsGoals: VerifiedCoachGoal[];
  streak: {
    currentStreak: number;
    bestStreak: number;
    todayIsNoSpend: boolean;
  };
  recentTransactions: Array<{
    id: string;
    date: string;
    dateFormatted: string;
    type: 'income' | 'expense';
    category: string;
    amount: number;
    amountFormatted: string;
    note: string;
  }>;
  activeAlerts: Array<{
    id: string;
    title: string;
    message: string;
    severity: SmartAlert['severity'];
    category: SmartAlert['category'];
  }>;
  localRecommendations: Array<{
    id: string;
    title: string;
    message: string;
    actionHint: string;
    tone: CoachRecommendation['tone'];
  }>;
  milestones: Array<{
    id: string;
    name: string;
    unlocked: boolean;
    progressHint: string;
  }>;
}

export interface BuildSnapshotInput {
  transactions: Transaction[];
  goals: SavingsGoal[];
  settings: AppSettings;
  totals: FinancialTotals;
  budgetSummary: BudgetSummary;
  streak: StreakSummary;
  alerts: SmartAlert[];
  coachTips: CoachRecommendation[];
  analytics: AnalyticsDatasets;
  todayStr?: string;
}

export function buildVerifiedCoachSnapshot({
  transactions,
  goals,
  settings,
  totals,
  budgetSummary,
  streak,
  alerts,
  coachTips,
  analytics,
  todayStr = getTodayLocalDate(),
}: BuildSnapshotInput): VerifiedCoachSnapshot {
  const fmt = (n: number) => formatCurrency(n, settings.currencyDisplay);
  const validTxs = transactions.filter((tx) => isValidLocalDate(tx.date));

  const allTimeSummary = computePeriodSummary(validTxs);

  const currentMonthKey = getLocalMonthKey(todayStr);
  const prevMonthDate = shiftLocalDate(`${currentMonthKey}-01`, -1);
  const prevMonthKey = getLocalMonthKey(prevMonthDate);

  const currentMonthTxs = validTxs.filter((tx) => getLocalMonthKey(tx.date) === currentMonthKey);
  const prevMonthTxs = validTxs.filter((tx) => getLocalMonthKey(tx.date) === prevMonthKey);
  const prevMonthSummary = computePeriodSummary(prevMonthTxs);

  const monthExpenseDelta = roundCurrency(
    analytics.monthlySummary.expenses - prevMonthSummary.expenses
  );
  const monthExpenseDeltaPct =
    prevMonthSummary.expenses > 0
      ? Math.round((monthExpenseDelta / prevMonthSummary.expenses) * 1000) / 10
      : null;

  const currentMonthCategories = computeCategoryBreakdown(currentMonthTxs);
  const prevMonthCategories = computeCategoryBreakdown(prevMonthTxs);

  const currentCatMap = new Map(currentMonthCategories.map((c) => [c.category, c.amount]));
  const prevCatMap = new Map(prevMonthCategories.map((c) => [c.category, c.amount]));
  const allMonthCats = new Set<string>([...currentCatMap.keys(), ...prevCatMap.keys()]);

  const topCategoryChanges: VerifiedCoachMonthComparisonCategory[] = [...allMonthCats]
    .map((category) => {
      const curr = roundCurrency(currentCatMap.get(category) ?? 0);
      const prev = roundCurrency(prevCatMap.get(category) ?? 0);
      const delta = roundCurrency(curr - prev);
      const deltaPct = prev > 0 ? Math.round((delta / prev) * 1000) / 10 : null;
      return {
        category,
        currentAmount: curr,
        currentAmountFormatted: fmt(curr),
        previousAmount: prev,
        previousAmountFormatted: fmt(prev),
        deltaAmount: delta,
        deltaAmountFormatted: fmt(delta),
        deltaPct,
      };
    })
    .sort((a, b) => Math.abs(b.deltaAmount) - Math.abs(a.deltaAmount))
    .slice(0, 6);

  const weekStart = getStartOfWeekLocal(todayStr);
  const prevWeekStart = shiftLocalDate(weekStart, -7);
  const prevWeekEnd = shiftLocalDate(weekStart, -1);
  const prevWeekTxs = validTxs.filter(
    (tx) => tx.date >= prevWeekStart && tx.date <= prevWeekEnd
  );
  const prevWeekSummary = computePeriodSummary(prevWeekTxs);
  const weekExpenseDelta = roundCurrency(
    analytics.weeklySummary.expenses - prevWeekSummary.expenses
  );
  const weekExpenseDeltaPct =
    prevWeekSummary.expenses > 0
      ? Math.round((weekExpenseDelta / prevWeekSummary.expenses) * 1000) / 10
      : null;

  const verifiedGoals: VerifiedCoachGoal[] = goals.map((goal) => {
    const metrics = computeGoalMetrics(goal, todayStr);
    return {
      id: goal.id,
      name: goal.name,
      targetAmount: roundCurrency(goal.targetAmount),
      targetAmountFormatted: fmt(goal.targetAmount),
      allocatedAmount: roundCurrency(goal.allocatedAmount),
      allocatedAmountFormatted: fmt(goal.allocatedAmount),
      remainingAmount: metrics.remainingAmount,
      remainingAmountFormatted: fmt(metrics.remainingAmount),
      percentCompleted: metrics.percentCompleted,
      daysRemaining: metrics.daysRemaining,
      dailySavingsRequired: metrics.dailySavingsRequired,
      dailySavingsRequiredFormatted: fmt(metrics.dailySavingsRequired),
      targetDate: goal.targetDate,
      targetDateFormatted: formatDisplayDate(goal.targetDate),
      status: metrics.status,
    };
  });

  const recentTransactions = [...validTxs]
    .sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
    })
    .slice(0, 15)
    .map((tx) => ({
      id: tx.id,
      date: tx.date,
      dateFormatted: formatDisplayDate(tx.date),
      type: tx.type,
      category: tx.category,
      amount: roundCurrency(tx.amount),
      amountFormatted: fmt(tx.amount),
      note: tx.note,
    }));

  return {
    asOfDate: todayStr,
    asOfDateFormatted: formatDisplayDate(todayStr),
    currencyDisplay: settings.currencyDisplay,
    dataFlags: {
      hasTransactions: validTxs.length > 0,
      hasIncome: totals.totalIncome > 0,
      isNegativeBalance: totals.currentBalance < 0,
      hasGoals: goals.length > 0,
      hasBudget: budgetSummary.monthlyBudget > 0,
      hasCurrentMonthTransactions: currentMonthTxs.length > 0,
      hasPreviousMonthExpenses: prevMonthSummary.expenses > 0,
    },
    totals: {
      totalIncome: totals.totalIncome,
      totalIncomeFormatted: fmt(totals.totalIncome),
      totalExpenses: totals.totalExpenses,
      totalExpensesFormatted: fmt(totals.totalExpenses),
      currentBalance: totals.currentBalance,
      currentBalanceFormatted: fmt(totals.currentBalance),
      totalAllocatedSavings: totals.totalAllocatedSavings,
      totalAllocatedSavingsFormatted: fmt(totals.totalAllocatedSavings),
      availableToAllocate: totals.availableToAllocate,
      availableToAllocateFormatted: fmt(totals.availableToAllocate),
      overAllocatedAmount: totals.overAllocatedAmount,
      overAllocatedAmountFormatted: fmt(totals.overAllocatedAmount),
      allTimeSavingsRatePct: allTimeSummary.savingsRatePct,
      transactionCount: validTxs.length,
      activeGoalsCount: totals.activeGoalsCount,
      completedGoalsCount: totals.completedGoalsCount,
    },
    currentMonth: {
      monthKey: currentMonthKey,
      monthLabel: formatMonthLabel(currentMonthKey),
      income: analytics.monthlySummary.income,
      incomeFormatted: fmt(analytics.monthlySummary.income),
      expenses: analytics.monthlySummary.expenses,
      expensesFormatted: fmt(analytics.monthlySummary.expenses),
      net: analytics.monthlySummary.net,
      netFormatted: fmt(analytics.monthlySummary.net),
      savingsRatePct: analytics.monthlySummary.savingsRatePct,
      transactionCount: analytics.monthlySummary.count,
    },
    previousMonth: {
      monthKey: prevMonthKey,
      monthLabel: formatMonthLabel(prevMonthKey),
      income: prevMonthSummary.income,
      incomeFormatted: fmt(prevMonthSummary.income),
      expenses: prevMonthSummary.expenses,
      expensesFormatted: fmt(prevMonthSummary.expenses),
      net: prevMonthSummary.net,
      netFormatted: fmt(prevMonthSummary.net),
      savingsRatePct: prevMonthSummary.savingsRatePct,
      expenseDeltaAmount: monthExpenseDelta,
      expenseDeltaAmountFormatted: fmt(monthExpenseDelta),
      expenseDeltaPct: monthExpenseDeltaPct,
      topCategoryChanges,
    },
    weekly: {
      thisWeekStart: weekStart,
      thisWeekExpenses: analytics.weeklySummary.expenses,
      thisWeekExpensesFormatted: fmt(analytics.weeklySummary.expenses),
      thisWeekIncome: analytics.weeklySummary.income,
      thisWeekIncomeFormatted: fmt(analytics.weeklySummary.income),
      lastWeekExpenses: prevWeekSummary.expenses,
      lastWeekExpensesFormatted: fmt(prevWeekSummary.expenses),
      expenseDeltaAmount: weekExpenseDelta,
      expenseDeltaAmountFormatted: fmt(weekExpenseDelta),
      expenseDeltaPct: weekExpenseDeltaPct,
      topCategory: analytics.weeklySummary.topCategory,
    },
    budget: {
      monthlyBudget: budgetSummary.monthlyBudget,
      monthlyBudgetFormatted: fmt(budgetSummary.monthlyBudget),
      currentMonthSpent: budgetSummary.currentMonthSpent,
      currentMonthSpentFormatted: fmt(budgetSummary.currentMonthSpent),
      remainingBudget: budgetSummary.remainingBudget,
      remainingBudgetFormatted: fmt(budgetSummary.remainingBudget),
      utilizationPct: budgetSummary.utilizationPct,
      status: budgetSummary.status,
    },
    categorySpendingAllTime: analytics.categoryBreakdown.map((item) => ({
      category: item.category,
      amount: item.amount,
      amountFormatted: fmt(item.amount),
      sharePct: item.sharePct,
    })),
    categorySpendingCurrentMonth: currentMonthCategories.map((item) => ({
      category: item.category,
      amount: item.amount,
      amountFormatted: fmt(item.amount),
      sharePct: item.sharePct,
    })),
    savingsGoals: verifiedGoals,
    streak: {
      currentStreak: streak.currentStreak,
      bestStreak: streak.bestStreak,
      todayIsNoSpend: streak.todayIsNoSpend,
    },
    recentTransactions,
    activeAlerts: alerts.map((a) => ({
      id: a.id,
      title: a.title,
      message: a.message,
      severity: a.severity,
      category: a.category,
    })),
    localRecommendations: coachTips.map((t) => ({
      id: t.id,
      title: t.title,
      message: t.message,
      actionHint: t.actionHint,
      tone: t.tone,
    })),
    milestones: computeSavingsMilestones(validTxs, goals, todayStr).map((m) => ({
      id: m.id,
      name: m.name,
      unlocked: m.unlocked,
      progressHint: m.progressHint,
    })),
  };
}

export const COACH_CHAT_STORAGE_KEY = 'moneywise_coach_chat_v1';

interface StorageLikeMinimal {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getSafeStorage(): StorageLikeMinimal | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeCoachMessages(raw: unknown): CoachChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: CoachChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const msg = item as Partial<CoachChatMessage>;
    if (typeof msg.id !== 'string' || !msg.id.trim()) continue;
    if (msg.role !== 'user' && msg.role !== 'assistant') continue;
    if (typeof msg.content !== 'string') continue;
    if (!msg.content.trim() && !msg.error) continue;
    cleaned.push({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      createdAt:
        typeof msg.createdAt === 'string' && msg.createdAt.trim()
          ? msg.createdAt
          : new Date().toISOString(),
      ...(typeof msg.error === 'string' && msg.error.trim() ? { error: msg.error } : {}),
      ...(typeof msg.retryPrompt === 'string' && msg.retryPrompt.trim()
        ? { retryPrompt: msg.retryPrompt.trim().slice(0, 2000) }
        : {}),
    });
  }
  return cleaned.slice(-60);
}

export function loadCoachMessages(
  storage: StorageLikeMinimal | null = getSafeStorage()
): CoachChatMessage[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(COACH_CHAT_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeCoachMessages(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCoachMessages(
  messages: CoachChatMessage[],
  storage: StorageLikeMinimal | null = getSafeStorage()
): void {
  if (!storage) return;
  try {
    const capped = sanitizeCoachMessages(messages).slice(-60);
    storage.setItem(COACH_CHAT_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearCoachMessages(
  storage: StorageLikeMinimal | null = getSafeStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(COACH_CHAT_STORAGE_KEY, JSON.stringify([]));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
