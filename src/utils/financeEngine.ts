import type {
  AppSettings,
  CoachRecommendation,
  CurrencyDisplay,
  SavingsGoal,
  SmartAlert,
  StreakDayStatus,
  StreakSummary,
  Transaction,
} from '../types/finance';
import { EXPENSE_CATEGORIES } from '../types/finance';
import { formatCurrency } from './currency';
import {
  daysBetweenLocalDates,
  enumerateLocalDates,
  formatMonthLabel,
  formatShortDate,
  getLocalMonthKey,
  getStartOfWeekLocal,
  getTodayLocalDate,
  isDateInRange,
  isValidLocalDate,
  parseLocalDate,
  shiftLocalDate,
} from './date';

export interface GoalMetrics {
  remainingAmount: number;
  percentCompleted: number;
  daysRemaining: number;
  dailySavingsRequired: number;
  isCompleted: boolean;
  isOverdue: boolean;
  status: 'completed' | 'overdue' | 'active';
}

export interface FinancialTotals {
  totalIncome: number;
  totalExpenses: number;
  currentBalance: number;
  totalAllocatedSavings: number;
  availableToAllocate: number;
  overAllocatedAmount: number;
  activeGoalsCount: number;
  completedGoalsCount: number;
}

export interface BudgetSummary {
  monthlyBudget: number;
  currentMonthSpent: number;
  remainingBudget: number;
  utilizationPct: number;
  status: 'unset' | 'healthy' | 'warning' | 'exceeded';
}

export interface PeriodSummary {
  income: number;
  expenses: number;
  net: number;
  savingsRatePct: number;
  incomeCount: number;
  expenseCount: number;
  count: number;
}

export interface CategoryShare {
  category: string;
  amount: number;
  sharePct: number;
}

export interface CashflowPoint {
  date: string;
  label: string;
  income: number;
  expense: number;
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const rounded = (sign * Math.round((Math.abs(value) + 1e-9) * 100)) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function computeSavingsRatePct(income: number, expenses: number): number {
  const cleanIncome = Number.isFinite(income) ? roundCurrency(income) : 0;
  const cleanExpenses = Number.isFinite(expenses) ? roundCurrency(expenses) : 0;
  if (cleanIncome <= 0) return 0;
  const net = roundCurrency(cleanIncome - cleanExpenses);
  return Math.max(0, Math.round((net / cleanIncome) * 1000) / 10);
}

export function computePeriodSummary(transactions: Transaction[]): PeriodSummary {
  let income = 0;
  let expenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const tx of transactions) {
    const amt = Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0;
    if (tx.type === 'income') {
      income += amt;
      incomeCount += 1;
    } else {
      expenses += amt;
      expenseCount += 1;
    }
  }

  const cleanIncome = roundCurrency(income);
  const cleanExpenses = roundCurrency(expenses);
  const net = roundCurrency(cleanIncome - cleanExpenses);

  return {
    income: cleanIncome,
    expenses: cleanExpenses,
    net,
    savingsRatePct: computeSavingsRatePct(cleanIncome, cleanExpenses),
    incomeCount,
    expenseCount,
    count: incomeCount + expenseCount,
  };
}

export function computeCategoryBreakdown(transactions: Transaction[]): CategoryShare[] {
  const categoryMap = new Map<string, number>();
  let totalExpenses = 0;

  for (const tx of transactions) {
    if (tx.type === 'expense') {
      const amt = Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0;
      totalExpenses += amt;
      categoryMap.set(tx.category, (categoryMap.get(tx.category) ?? 0) + amt);
    }
  }

  const cleanTotal = roundCurrency(totalExpenses);
  const knownCategories = new Set<string>(EXPENSE_CATEGORIES);
  const allCategories = [
    ...EXPENSE_CATEGORIES,
    ...[...categoryMap.keys()].filter((k) => !knownCategories.has(k)),
  ];

  return allCategories
    .map((cat) => {
      const amount = roundCurrency(categoryMap.get(cat) ?? 0);
      return {
        category: cat,
        amount,
        sharePct: cleanTotal > 0 ? Math.round((amount / cleanTotal) * 100) : 0,
      };
    })
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

export function computeCashflowSeries(
  transactions: Transaction[],
  timeframe: 'all' | 'month' | 'week',
  todayStr: string = getTodayLocalDate()
): CashflowPoint[] {
  const validTxs = transactions.filter((tx) => isValidLocalDate(tx.date));
  if (validTxs.length === 0) return [];

  const dayMap = new Map<string, { income: number; expense: number }>();
  let minDate = validTxs[0].date;
  let maxDate = validTxs[0].date;

  for (const tx of validTxs) {
    if (tx.date < minDate) minDate = tx.date;
    if (tx.date > maxDate) maxDate = tx.date;
    const entry = dayMap.get(tx.date) ?? { income: 0, expense: 0 };
    const amt = Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0;
    if (tx.type === 'income') entry.income += amt;
    else entry.expense += amt;
    dayMap.set(tx.date, entry);
  }

  if (timeframe === 'all' && todayStr > maxDate) {
    maxDate = todayStr;
  }

  const enumerated = enumerateLocalDates(minDate, maxDate);
  if (enumerated.length > 0 && enumerated.length <= 45) {
    const list =
      enumerated.length === 1 ? [shiftLocalDate(enumerated[0], -1), enumerated[0]] : enumerated;
    return list.map((date) => {
      const entry = dayMap.get(date) ?? { income: 0, expense: 0 };
      return {
        date,
        label: formatShortDate(date),
        income: roundCurrency(entry.income),
        expense: roundCurrency(entry.expense),
      };
    });
  }

  const sortedDates = [...dayMap.keys()].sort();
  if (sortedDates.length === 1) {
    sortedDates.unshift(shiftLocalDate(sortedDates[0], -1));
  }
  return sortedDates.map((date) => {
    const entry = dayMap.get(date) ?? { income: 0, expense: 0 };
    return {
      date,
      label: formatShortDate(date),
      income: roundCurrency(entry.income),
      expense: roundCurrency(entry.expense),
    };
  });
}

export function computeFinancialTotals(
  transactions: Transaction[],
  goals: SavingsGoal[]
): FinancialTotals {
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const tx of transactions) {
    const amt = Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0;
    if (tx.type === 'income') {
      totalIncome += amt;
    } else {
      totalExpenses += amt;
    }
  }

  totalIncome = roundCurrency(totalIncome);
  totalExpenses = roundCurrency(totalExpenses);
  const currentBalance = roundCurrency(totalIncome - totalExpenses);
  const totalAllocatedSavings = roundCurrency(
    goals.reduce(
      (sum, g) => sum + (Number.isFinite(g.allocatedAmount) ? Math.max(0, g.allocatedAmount) : 0),
      0
    )
  );
  const availableToAllocate = roundCurrency(Math.max(0, currentBalance - totalAllocatedSavings));
  const overAllocatedAmount =
    totalAllocatedSavings > 0
      ? roundCurrency(Math.max(0, totalAllocatedSavings - currentBalance))
      : 0;

  const completedGoalsCount = goals.filter(
    (g) => g.targetAmount > 0 && roundCurrency(g.allocatedAmount) >= roundCurrency(g.targetAmount)
  ).length;
  const activeGoalsCount = goals.length - completedGoalsCount;

  return {
    totalIncome,
    totalExpenses,
    currentBalance,
    totalAllocatedSavings,
    availableToAllocate,
    overAllocatedAmount,
    activeGoalsCount,
    completedGoalsCount,
  };
}

export function computeBudgetSummary(
  transactions: Transaction[],
  monthlyBudget: number,
  todayStr: string = getTodayLocalDate()
): BudgetSummary {
  const currentMonthKey = getLocalMonthKey(todayStr);
  const currentMonthSpent = roundCurrency(
    transactions
      .filter(
        (tx) =>
          tx.type === 'expense' &&
          isValidLocalDate(tx.date) &&
          getLocalMonthKey(tx.date) === currentMonthKey
      )
      .reduce((sum, tx) => sum + (Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0), 0)
  );

  const safeBudget = Number.isFinite(monthlyBudget) ? roundCurrency(monthlyBudget) : 0;
  if (safeBudget <= 0) {
    return {
      monthlyBudget: 0,
      currentMonthSpent,
      remainingBudget: 0,
      utilizationPct: 0,
      status: 'unset',
    };
  }

  const remainingBudget = roundCurrency(safeBudget - currentMonthSpent);
  const rawPct = (currentMonthSpent / safeBudget) * 100;
  const utilizationPct = Math.round(rawPct * 10) / 10;
  let status: BudgetSummary['status'] = 'healthy';
  if (currentMonthSpent > safeBudget) {
    status = 'exceeded';
  } else if (rawPct >= 80) {
    status = 'warning';
  }

  return {
    monthlyBudget: safeBudget,
    currentMonthSpent,
    remainingBudget,
    utilizationPct,
    status,
  };
}

export function computeGoalMetrics(
  goal: SavingsGoal,
  todayStr: string = getTodayLocalDate()
): GoalMetrics {
  const targetAmount = Number.isFinite(goal.targetAmount)
    ? roundCurrency(Math.max(0, goal.targetAmount))
    : 0;
  const allocatedAmount = Number.isFinite(goal.allocatedAmount)
    ? roundCurrency(Math.max(0, goal.allocatedAmount))
    : 0;
  const remainingAmount = roundCurrency(Math.max(0, targetAmount - allocatedAmount));
  const isCompleted = targetAmount > 0 && allocatedAmount >= targetAmount;
  const rawPercent = targetAmount > 0 ? Math.round((allocatedAmount / targetAmount) * 100) : 0;
  const percentCompleted = isCompleted ? 100 : Math.max(0, Math.min(99, rawPercent));
  const daysRemaining = isValidLocalDate(goal.targetDate)
    ? daysBetweenLocalDates(todayStr, goal.targetDate)
    : 0;
  const isOverdue = !isCompleted && daysRemaining < 0;

  let dailySavingsRequired = 0;
  if (!isCompleted) {
    dailySavingsRequired =
      daysRemaining > 0 ? roundCurrency(remainingAmount / daysRemaining) : remainingAmount;
  }

  return {
    remainingAmount,
    percentCompleted,
    daysRemaining,
    dailySavingsRequired,
    isCompleted,
    isOverdue,
    status: isCompleted ? 'completed' : isOverdue ? 'overdue' : 'active',
  };
}

export function computeNoSpendStreak(
  transactions: Transaction[],
  todayStr: string = getTodayLocalDate()
): StreakSummary {
  const expenseDates = new Set(
    transactions
      .filter((tx) => tx.type === 'expense' && isValidLocalDate(tx.date) && tx.date <= todayStr)
      .map((tx) => tx.date)
  );
  const incomeDates = new Set(
    transactions
      .filter((tx) => tx.type === 'income' && isValidLocalDate(tx.date) && tx.date <= todayStr)
      .map((tx) => tx.date)
  );

  const recentDays: StreakDayStatus[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const date = shiftLocalDate(todayStr, offset);
    const parsed = parseLocalDate(date);
    const label = parsed
      ? parsed.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2)
      : '';
    const dayNumber = parsed ? String(parsed.getDate()) : '';
    recentDays.push({
      date,
      label,
      dayNumber,
      hasExpense: expenseDates.has(date),
      hasIncome: incomeDates.has(date),
      isToday: offset === 0,
    });
  }

  const validPastDates = transactions
    .map((tx) => tx.date)
    .filter((d) => d <= todayStr && isValidLocalDate(d))
    .sort();

  if (validPastDates.length === 0) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      todayIsNoSpend: true,
      encouragement: 'Log your first transaction to start tracking your no-spend streak.',
      recentDays,
    };
  }

  const minLookbackStart = shiftLocalDate(todayStr, -730);
  const startDate = validPastDates[0] < minLookbackStart ? minLookbackStart : validPastDates[0];
  const allDays = enumerateLocalDates(startDate, todayStr);

  let currentRun = 0;
  let bestStreak = 0;

  for (const day of allDays) {
    if (!expenseDates.has(day)) {
      currentRun += 1;
      if (currentRun > bestStreak) {
        bestStreak = currentRun;
      }
    } else {
      currentRun = 0;
    }
  }

  const todayHasExpense = expenseDates.has(todayStr);
  let encouragement = 'Keep today expense-free to grow your streak.';
  if (currentRun >= 7) {
    encouragement = `${currentRun} straight days without spending—exceptional discipline.`;
  } else if (currentRun >= 3) {
    encouragement = `${currentRun} days strong. Small daily skips build real savings.`;
  } else if (currentRun >= 1) {
    encouragement = 'Today is spending-free so far. Stay mindful until midnight.';
  } else if (todayHasExpense) {
    encouragement = 'You logged an expense today. Tomorrow is a fresh start for your streak.';
  }

  return {
    currentStreak: currentRun,
    bestStreak,
    todayIsNoSpend: !todayHasExpense,
    encouragement,
    recentDays,
  };
}

export function computeSmartAlerts(
  transactions: Transaction[],
  goals: SavingsGoal[],
  settings: AppSettings,
  todayStr: string = getTodayLocalDate()
): SmartAlert[] {
  const alerts: SmartAlert[] = [];
  const fmt = (n: number) => formatCurrency(n, settings.currencyDisplay);
  const totals = computeFinancialTotals(transactions, goals);
  const budget = computeBudgetSummary(transactions, settings.monthlyBudget, todayStr);

  // 1. Monthly budget alerts (80% warning & >100% exceeded)
  if (budget.status === 'exceeded') {
    alerts.push({
      id: 'budget-exceeded',
      title: 'Monthly Budget Exceeded',
      message: `You have spent ${fmt(budget.currentMonthSpent)} this month, exceeding your ${fmt(
        budget.monthlyBudget
      )} limit by ${fmt(Math.abs(budget.remainingBudget))}.`,
      severity: 'danger',
      category: 'budget',
    });
  } else if (budget.status === 'warning') {
    alerts.push({
      id: 'budget-warning',
      title: 'Monthly Budget at ' + budget.utilizationPct + '%',
      message: `Only ${fmt(budget.remainingBudget)} remains from your ${fmt(
        budget.monthlyBudget
      )} monthly budget.`,
      severity: 'warning',
      category: 'budget',
    });
  }

  // 2. Balance & unallocated cash health (mutually exclusive to avoid contradictions)
  if (totals.overAllocatedAmount > 0) {
    alerts.push({
      id: 'over-allocated',
      title: 'Balance Below Goal Allocations',
      message: `Your expenses reduced your current balance ${fmt(
        totals.overAllocatedAmount
      )} below your allocated goal savings. Consider withdrawing from a goal or logging new income.`,
      severity: 'warning',
      category: 'goal',
    });
  } else if (totals.currentBalance < 0) {
    alerts.push({
      id: 'negative-balance',
      title: 'Negative Current Balance',
      message: `Your total expenses exceed total income by ${fmt(
        Math.abs(totals.currentBalance)
      )}. Pause discretionary spending or log income to recover.`,
      severity: 'danger',
      category: 'budget',
    });
  } else if (
    totals.totalIncome > 0 &&
    totals.availableToAllocate <= Math.min(100, roundCurrency(totals.totalIncome * 0.1))
  ) {
    alerts.push({
      id: 'low-available-balance',
      title: 'Low Available Balance',
      message: `Only ${fmt(
        totals.availableToAllocate
      )} remains unallocated right now. Keep daily expenses light before adding new goal deposits.`,
      severity: 'warning',
      category: 'goal',
    });
  }

  // 3. Goal completion, overdue, behind schedule, and daily savings alerts
  for (const goal of goals) {
    const metrics = computeGoalMetrics(goal, todayStr);
    if (metrics.isCompleted) {
      alerts.push({
        id: `goal-complete-${goal.id}`,
        title: `Goal Reached: ${goal.name}`,
        message: `You fully funded ${fmt(goal.targetAmount)} for ${goal.name}.`,
        severity: 'success',
        category: 'goal',
      });
    } else if (metrics.isOverdue) {
      alerts.push({
        id: `goal-overdue-${goal.id}`,
        title: `Goal Overdue: ${goal.name}`,
        message: `Target date (${formatShortDate(goal.targetDate)}) passed with ${fmt(
          metrics.remainingAmount
        )} still needed.`,
        severity: 'danger',
        category: 'goal',
      });
    } else if (metrics.daysRemaining === 0) {
      alerts.push({
        id: `goal-pace-${goal.id}`,
        title: `${goal.name}: Due today`,
        message: `Allocate ${fmt(metrics.remainingAmount)} today to reach ${fmt(
          goal.targetAmount
        )} on time.`,
        severity: 'warning',
        category: 'goal',
      });
    } else {
      const totalDays =
        isValidLocalDate(goal.createdAt) && isValidLocalDate(goal.targetDate)
          ? daysBetweenLocalDates(goal.createdAt, goal.targetDate)
          : 0;
      const elapsedDays = isValidLocalDate(goal.createdAt)
        ? Math.max(0, daysBetweenLocalDates(goal.createdAt, todayStr))
        : 0;
      const expectedPct = totalDays > 0 ? Math.min(100, (elapsedDays / totalDays) * 100) : 0;
      const isBehindSchedule =
        totalDays > 0 && elapsedDays >= 2 && metrics.percentCompleted + 15 < expectedPct;

      alerts.push({
        id: `goal-pace-${goal.id}`,
        title: isBehindSchedule
          ? `${goal.name}: Behind schedule (${metrics.daysRemaining} ${
              metrics.daysRemaining === 1 ? 'day' : 'days'
            } left)`
          : `${goal.name}: ${metrics.daysRemaining} ${
              metrics.daysRemaining === 1 ? 'day' : 'days'
            } left`,
        message: `Allocate ${fmt(metrics.dailySavingsRequired)}/day to reach ${fmt(
          goal.targetAmount
        )} on time.`,
        severity: metrics.daysRemaining <= 7 || isBehindSchedule ? 'warning' : 'info',
        category: 'goal',
      });
    }
  }

  // 4. Highest spending category & share
  const topCategories = computeCategoryBreakdown(transactions);
  if (topCategories.length > 0 && totals.totalExpenses > 0) {
    const top = topCategories[0];
    alerts.push({
      id: 'top-category',
      title: `Top Spending: ${top.category} (${top.sharePct}%)`,
      message: `${top.category} accounts for ${fmt(top.amount)} (${top.sharePct}% of your ${fmt(
        totals.totalExpenses
      )} total expenses).`,
      severity: top.sharePct >= 45 ? 'warning' : 'info',
      category: 'spending',
    });
  }

  // 5. Weekly spending summary & unusual spending increase
  const expenseTxs = transactions.filter(
    (tx) => tx.type === 'expense' && isValidLocalDate(tx.date)
  );
  const weekStart = getStartOfWeekLocal(todayStr);
  const prevWeekStart = shiftLocalDate(weekStart, -7);
  const prevWeekEnd = shiftLocalDate(weekStart, -1);

  const thisWeekSpent = roundCurrency(
    expenseTxs
      .filter((tx) => isDateInRange(tx.date, weekStart, todayStr))
      .reduce((sum, tx) => sum + tx.amount, 0)
  );

  const prevWeekSpent = roundCurrency(
    expenseTxs
      .filter((tx) => isDateInRange(tx.date, prevWeekStart, prevWeekEnd))
      .reduce((sum, tx) => sum + tx.amount, 0)
  );

  if (thisWeekSpent > 0) {
    alerts.push({
      id: 'weekly-summary',
      title: 'Weekly Spending Summary',
      message: `You spent ${fmt(thisWeekSpent)} so far this week (${formatShortDate(
        weekStart
      )} – ${formatShortDate(todayStr)}).`,
      severity: 'info',
      category: 'spending',
    });
  }

  if (prevWeekSpent > 0 && thisWeekSpent > roundCurrency(prevWeekSpent * 1.25)) {
    const jumpPct = Math.round(((thisWeekSpent - prevWeekSpent) / prevWeekSpent) * 100);
    alerts.push({
      id: 'unusual-spike',
      title: `Unusual Spending Spike (+${jumpPct}%)`,
      message: `Spending this week (${fmt(thisWeekSpent)}) is ${jumpPct}% higher than last week (${fmt(
        prevWeekSpent
      )}).`,
      severity: 'warning',
      category: 'spending',
    });
  }

  // 6. Inactivity reminder
  const validActivityDates = transactions
    .map((tx) => tx.date)
    .filter((d) => isValidLocalDate(d) && d <= todayStr)
    .sort();
  if (validActivityDates.length > 0) {
    const latestDate = validActivityDates[validActivityDates.length - 1];
    const daysSinceLast = daysBetweenLocalDates(latestDate, todayStr);
    if (daysSinceLast >= 3) {
      alerts.push({
        id: 'inactivity-reminder',
        title: `No Activity for ${daysSinceLast} Days`,
        message: `Your last entry was on ${formatShortDate(
          latestDate
        )}. Log any recent pocket money or expenses to keep insights accurate.`,
        severity: 'info',
        category: 'activity',
      });
    }
  } else if (transactions.length === 0) {
    alerts.push({
      id: 'empty-reminder',
      title: 'Start Your Ledger',
      message: 'Add your pocket money or first expense to unlock live alerts and budget tracking.',
      severity: 'info',
      category: 'activity',
    });
  }

  return alerts;
}

export function computeMoneyCoachTips(
  transactions: Transaction[],
  goals: SavingsGoal[],
  settings: AppSettings,
  todayStr: string = getTodayLocalDate()
): CoachRecommendation[] {
  const tips: CoachRecommendation[] = [];
  const fmt = (n: number) => formatCurrency(n, settings.currencyDisplay);
  const totals = computeFinancialTotals(transactions, goals);
  const budget = computeBudgetSummary(transactions, settings.monthlyBudget, todayStr);
  const streak = computeNoSpendStreak(transactions, todayStr);

  if (transactions.length === 0) {
    return [
      {
        id: 'coach-start',
        title: 'Log your first pocket money entry',
        message:
          'Once you record your income and daily expenses, Money Coach will spot spending patterns and calculate realistic daily savings targets.',
        actionHint: 'Add an income or expense entry to begin.',
        tone: 'nudge',
      },
    ];
  }

  const weekStart = getStartOfWeekLocal(todayStr);
  const prevWeekStart = shiftLocalDate(weekStart, -7);
  const prevWeekEnd = shiftLocalDate(weekStart, -1);

  const currentMonthKey = getLocalMonthKey(todayStr);
  const prevMonthDate = shiftLocalDate(`${currentMonthKey}-01`, -1);
  const prevMonthKey = getLocalMonthKey(prevMonthDate);

  const expenses = transactions.filter((tx) => tx.type === 'expense');

  // Category spend this week & this month
  const thisWeekByCategory = new Map<string, number>();
  const thisMonthByCategory = new Map<string, number>();
  const prevMonthByCategory = new Map<string, number>();

  let thisWeekExpense = 0;
  let prevWeekExpense = 0;

  for (const tx of expenses) {
    if (!isValidLocalDate(tx.date)) continue;
    if (isDateInRange(tx.date, weekStart, todayStr)) {
      thisWeekExpense += tx.amount;
      thisWeekByCategory.set(tx.category, (thisWeekByCategory.get(tx.category) ?? 0) + tx.amount);
    } else if (isDateInRange(tx.date, prevWeekStart, prevWeekEnd)) {
      prevWeekExpense += tx.amount;
    }

    const mKey = getLocalMonthKey(tx.date);
    if (mKey === currentMonthKey) {
      thisMonthByCategory.set(tx.category, (thisMonthByCategory.get(tx.category) ?? 0) + tx.amount);
    } else if (mKey === prevMonthKey) {
      prevMonthByCategory.set(tx.category, (prevMonthByCategory.get(tx.category) ?? 0) + tx.amount);
    }
  }

  // 1. Week-over-week reduction or spike
  if (prevWeekExpense > 0 && thisWeekExpense < prevWeekExpense) {
    const savedDiff = roundCurrency(prevWeekExpense - thisWeekExpense);
    tips.push({
      id: 'coach-reduced-spending',
      title: 'You reduced your spending compared with last week',
      message: `Your spending is down by ${fmt(savedDiff)} compared to last week (${fmt(
        roundCurrency(thisWeekExpense)
      )} vs ${fmt(roundCurrency(prevWeekExpense))}).`,
      actionHint:
        totals.availableToAllocate > 0
          ? `Move ${fmt(Math.min(savedDiff, totals.availableToAllocate))} toward a savings goal.`
          : 'Keep expenses lean to rebuild your unallocated balance.',
      tone: 'positive',
    });
  }

  // 2. Top weekly category insight (e.g., Food / Shopping)
  if (thisWeekByCategory.size > 0 && thisWeekExpense > 0) {
    const [topWeekCat, topWeekVal] = [...thisWeekByCategory.entries()].sort((a, b) => b[1] - a[1])[0];
    const cleanTopWeekVal = roundCurrency(topWeekVal);
    const pct = Math.round((cleanTopWeekVal / thisWeekExpense) * 100);
    tips.push({
      id: 'coach-week-top-cat',
      title: `You are spending more on ${topWeekCat.toLowerCase()} this week`,
      message: `${topWeekCat} makes up ${pct}% (${fmt(cleanTopWeekVal)}) of your weekly expenses so far.`,
      actionHint: `Try trimming one ${topWeekCat.toLowerCase()} purchase this week to save ${fmt(
        Math.max(50, Math.round(cleanTopWeekVal * 0.2))
      )}.`,
      tone: pct >= 40 ? 'caution' : 'nudge',
    });
  }

  // 3. Monthly category increase check
  for (const [cat, currVal] of thisMonthByCategory.entries()) {
    const prevVal = roundCurrency(prevMonthByCategory.get(cat) ?? 0);
    const cleanCurrVal = roundCurrency(currVal);
    if (prevVal > 0 && cleanCurrVal > roundCurrency(prevVal * 1.15)) {
      const incPct = Math.round(((cleanCurrVal - prevVal) / prevVal) * 100);
      tips.push({
        id: `coach-month-inc-${cat}`,
        title: `Your ${cat.toLowerCase()} expenses increased this month`,
        message: `${cat} spending rose ${incPct}% from ${fmt(prevVal)} last month to ${fmt(cleanCurrVal)} this month.`,
        actionHint: `Cap ${cat.toLowerCase()} at ${fmt(Math.round(prevVal))} next month.`,
        tone: 'caution',
      });
      break;
    }
  }

  // 4. Close to reaching a savings goal / daily savings target
  const activeGoals = goals
    .map((g) => ({ goal: g, metrics: computeGoalMetrics(g, todayStr) }))
    .filter((item) => !item.metrics.isCompleted)
    .sort((a, b) => b.metrics.percentCompleted - a.metrics.percentCompleted);

  if (activeGoals.length > 0) {
    const topGoal = activeGoals[0];
    if (topGoal.metrics.isOverdue) {
      tips.push({
        id: `coach-goal-overdue-${topGoal.goal.id}`,
        title: `${topGoal.goal.name} needs a revised deadline`,
        message: `Target date (${formatShortDate(topGoal.goal.targetDate)}) passed with ${fmt(
          topGoal.metrics.remainingAmount
        )} remaining.`,
        actionHint:
          totals.availableToAllocate > 0
            ? `Allocate from your ${fmt(totals.availableToAllocate)} available balance or extend the target date.`
            : 'Update the goal target date in Savings Goals to set a new daily pace.',
        tone: 'caution',
      });
    } else if (topGoal.metrics.percentCompleted >= 60) {
      tips.push({
        id: `coach-goal-close-${topGoal.goal.id}`,
        title: 'You are close to reaching your savings goal',
        message: `${topGoal.goal.name} is ${topGoal.metrics.percentCompleted}% funded—only ${fmt(
          topGoal.metrics.remainingAmount
        )} remaining.`,
        actionHint:
          topGoal.metrics.daysRemaining === 0
            ? `Allocate ${fmt(topGoal.metrics.remainingAmount)} today to complete on schedule.`
            : `Save ${fmt(topGoal.metrics.dailySavingsRequired)}/day to finish on schedule.`,
        tone: 'positive',
      });
    } else {
      const dailyHabit = Math.max(50, Math.min(500, topGoal.metrics.dailySavingsRequired));
      tips.push({
        id: `coach-daily-save-${topGoal.goal.id}`,
        title: `Try saving ${fmt(dailyHabit)} every day`,
        message:
          topGoal.metrics.daysRemaining === 0
            ? `${topGoal.goal.name} is due today with ${fmt(topGoal.metrics.remainingAmount)} left to fund.`
            : `Setting aside ${fmt(topGoal.metrics.dailySavingsRequired)}/day puts ${
                topGoal.goal.name
              } right on track for ${formatShortDate(topGoal.goal.targetDate)}.`,
        actionHint:
          totals.availableToAllocate > 0
            ? `You currently have ${fmt(totals.availableToAllocate)} unallocated balance ready to assign.`
            : 'Keep expenses lean this week to free up cash for your goal.',
        tone: 'nudge',
      });
    }
  } else if (totals.currentBalance > 0) {
    const suggestedDaily = Math.max(50, Math.round(totals.currentBalance * 0.05));
    tips.push({
      id: 'coach-daily-habit',
      title: `Try saving ${fmt(suggestedDaily)} every day`,
      message: `Even small daily transfers add up to ${fmt(suggestedDaily * 30)} in a single month.`,
      actionHint: 'Create a savings goal in Savings Goals to lock in your target.',
      tone: 'nudge',
    });
  } else {
    tips.push({
      id: 'coach-rebuild-balance',
      title: 'Focus on rebuilding a positive balance',
      message: 'Once your income exceeds expenses, you can allocate surplus funds toward savings goals.',
      actionHint: 'Review your highest spending category in Analytics to spot quick cuts.',
      tone: 'caution',
    });
  }

  // 5. Budget & Unallocated balance coaching
  if (budget.status === 'healthy' && budget.monthlyBudget > 0 && totals.availableToAllocate >= 100) {
    tips.push({
      id: 'coach-budget-surplus',
      title: 'Healthy monthly budget pacing',
      message: `You have only used ${budget.utilizationPct}% of your ${fmt(
        budget.monthlyBudget
      )} monthly budget and have ${fmt(totals.availableToAllocate)} unallocated cash.`,
      actionHint: 'Consider allocating part of your surplus before month-end.',
      tone: 'positive',
    });
  } else if (budget.status === 'exceeded' || budget.status === 'warning') {
    tips.push({
      id: 'coach-budget-guard',
      title: 'Protect your monthly budget margin',
      message: `You are at ${budget.utilizationPct}% of your monthly budget. Deferring non-essential shopping for 3 days helps rebalance.`,
      actionHint: 'Aim for two consecutive no-spend days this week.',
      tone: 'caution',
    });
  }

  // 6. Streak encouragement
  if (streak.currentStreak >= 2) {
    tips.push({
      id: 'coach-streak',
      title: `${streak.currentStreak}-day no-spend streak active`,
      message: streak.encouragement,
      actionHint: `Best recorded streak: ${streak.bestStreak} ${
        streak.bestStreak === 1 ? 'day' : 'days'
      }.`,
      tone: 'positive',
    });
  }

  return tips;
}

export interface AnalyticsDatasets {
  incomeVsExpenseByMonth: Array<{ month: string; income: number; expense: number; net: number }>;
  categoryBreakdown: Array<{ category: string; amount: number; sharePct: number }>;
  monthlySpendingTrend: Array<{ date: string; label: string; spent: number }>;
  savingsTrend: Array<{ label: string; balance: number; allocatedTarget: number }>;
  weeklySummary: {
    income: number;
    expenses: number;
    net: number;
    count: number;
    topCategory: string | null;
  };
  monthlySummary: {
    income: number;
    expenses: number;
    net: number;
    count: number;
    savingsRatePct: number;
  };
}

export function computeAnalyticsDatasets(
  transactions: Transaction[],
  goals: SavingsGoal[],
  todayStr: string = getTodayLocalDate()
): AnalyticsDatasets {
  const validTxs = transactions.filter((tx) => isValidLocalDate(tx.date));
  const monthMap = new Map<string, { income: number; expense: number }>();

  for (const tx of validTxs) {
    const mKey = getLocalMonthKey(tx.date);
    const entry = monthMap.get(mKey) ?? { income: 0, expense: 0 };
    const amt = Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0;
    if (tx.type === 'income') {
      entry.income += amt;
    } else {
      entry.expense += amt;
    }
    monthMap.set(mKey, entry);
  }

  const sortedMonths = [...monthMap.keys()].sort();
  if (sortedMonths.length === 0) {
    sortedMonths.push(getLocalMonthKey(todayStr));
  }

  const incomeVsExpenseByMonth = sortedMonths.map((mKey) => {
    const entry = monthMap.get(mKey) ?? { income: 0, expense: 0 };
    const income = roundCurrency(entry.income);
    const expense = roundCurrency(entry.expense);
    return {
      month: formatMonthLabel(mKey),
      income,
      expense,
      net: roundCurrency(income - expense),
    };
  });

  const categoryBreakdown = computeCategoryBreakdown(validTxs);

  // Daily spending over last 14 days for monthly spending velocity chart
  const dailyExpenseMap = new Map<string, number>();
  for (const tx of validTxs) {
    if (tx.type === 'expense') {
      const amt = Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0;
      dailyExpenseMap.set(tx.date, (dailyExpenseMap.get(tx.date) ?? 0) + amt);
    }
  }

  const monthlySpendingTrend: Array<{ date: string; label: string; spent: number }> = [];
  for (let offset = -13; offset <= 0; offset += 1) {
    const d = shiftLocalDate(todayStr, offset);
    monthlySpendingTrend.push({
      date: d,
      label: formatShortDate(d),
      spent: roundCurrency(dailyExpenseMap.get(d) ?? 0),
    });
  }

  // Cumulative balance & savings trend across sorted transaction dates
  const chronological = [...validTxs].sort((a, b) => a.date.localeCompare(b.date));
  const totalGoalTarget = roundCurrency(
    goals.reduce((s, g) => s + (Number.isFinite(g.targetAmount) ? Math.max(0, g.targetAmount) : 0), 0)
  );
  const dateNetMap = new Map<string, number>();
  for (const tx of chronological) {
    const amt = Number.isFinite(tx.amount) ? Math.max(0, tx.amount) : 0;
    const delta = tx.type === 'income' ? amt : -amt;
    dateNetMap.set(tx.date, (dateNetMap.get(tx.date) ?? 0) + delta);
  }
  let runningBalance = 0;
  const savingsTrend = [...dateNetMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, delta]) => {
      runningBalance = roundCurrency(runningBalance + delta);
      return {
        label: formatShortDate(date),
        balance: runningBalance,
        allocatedTarget: totalGoalTarget,
      };
    });

  // Weekly & Monthly summaries using central period summary
  const weekStart = getStartOfWeekLocal(todayStr);
  const weekTxs = validTxs.filter((tx) => isDateInRange(tx.date, weekStart, todayStr));
  const weekSummary = computePeriodSummary(weekTxs);
  const weekBreakdown = computeCategoryBreakdown(weekTxs);
  const topWeekCat = weekBreakdown.length > 0 ? weekBreakdown[0].category : null;

  const currentMonthKey = getLocalMonthKey(todayStr);
  const monthTxs = validTxs.filter((tx) => getLocalMonthKey(tx.date) === currentMonthKey);
  const monthSummary = computePeriodSummary(monthTxs);

  return {
    incomeVsExpenseByMonth,
    categoryBreakdown,
    monthlySpendingTrend,
    savingsTrend,
    weeklySummary: {
      income: weekSummary.income,
      expenses: weekSummary.expenses,
      net: weekSummary.net,
      count: weekSummary.count,
      topCategory: topWeekCat,
    },
    monthlySummary: {
      income: monthSummary.income,
      expenses: monthSummary.expenses,
      net: monthSummary.net,
      count: monthSummary.count,
      savingsRatePct: monthSummary.savingsRatePct,
    },
  };
}
