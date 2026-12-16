import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnalyticsView } from '../components/AnalyticsView';
import { CoachView } from '../components/CoachView';
import { DashboardView } from '../components/DashboardView';
import { GoalsView } from '../components/GoalsView';
import { TransactionsView } from '../components/TransactionsView';
import { FinanceProvider } from '../context/FinanceContext';
import type { AppSettings, SavingsGoal, Transaction } from '../types/finance';
import { daysBetweenLocalDates, isValidLocalDate, shiftLocalDate } from './date';
import {
  applyAddGoal,
  applyAddTransaction,
  applyAllocateToGoal,
  applyDeleteGoal,
  applyDeleteTransaction,
  applyUpdateGoal,
  applyUpdateTransaction,
} from './financeActions';
import {
  computeAnalyticsDatasets,
  computeBudgetSummary,
  computeCashflowSeries,
  computeFinancialTotals,
  computeGoalMetrics,
  computeMoneyCoachTips,
  computeNoSpendStreak,
  computePeriodSummary,
  computeSavingsRatePct,
  computeSmartAlerts,
  roundCurrency,
} from './financeEngine';
import { STORAGE_KEYS, type StorageLike } from './persistence';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function installTestBrowserEnv(storage: StorageLike): () => void {
  const keys = () =>
    [
      STORAGE_KEYS.INITIALIZED,
      STORAGE_KEYS.TRANSACTIONS,
      STORAGE_KEYS.GOALS,
      STORAGE_KEYS.SETTINGS,
    ].filter((k) => storage.getItem(k) !== null);

  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  const prevWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { localStorage?: Storage }).localStorage = {
    get length() {
      return keys().length;
    },
    clear() {},
    getItem(key: string) {
      return storage.getItem(key);
    },
    key(index: number) {
      return keys()[index] ?? null;
    },
    removeItem() {},
    setItem(key: string, value: string) {
      storage.setItem(key, value);
    },
  };

  (globalThis as { window?: unknown }).window = {
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  return () => {
    if (prevStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    }
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  };
}

const DEFAULT_SETTINGS: AppSettings = {
  monthlyBudget: 2000,
  theme: 'light',
  currencyDisplay: 'INR_IN',
};

const TODAY = '2026-06-15';
const CREATED_AT = `${TODAY}T10:00:00.000Z`;

test('F1. Transaction calculations: summation, edit replacement, delete recalculation, validation, and 2-decimal precision', () => {
  let txs: Transaction[] = [];

  const add1 = applyAddTransaction(txs, {
    date: TODAY,
    type: 'income',
    category: 'Pocket Money',
    amount: 0.1,
    note: 'Precision A',
  });
  assert.equal(add1.ok, true);
  txs = add1.transactions!;

  const add2 = applyAddTransaction(txs, {
    date: TODAY,
    type: 'income',
    category: 'Gift',
    amount: 0.2,
    note: 'Precision B',
  });
  assert.equal(add2.ok, true);
  txs = add2.transactions!;

  const add3 = applyAddTransaction(txs, {
    date: TODAY,
    type: 'expense',
    category: 'Food',
    amount: 0.3,
    note: 'Precision C',
  });
  assert.equal(add3.ok, true);
  txs = add3.transactions!;

  let totals = computeFinancialTotals(txs, []);
  assert.equal(totals.totalIncome, 0.3);
  assert.equal(totals.totalExpenses, 0.3);
  assert.equal(totals.currentBalance, 0);

  // Reject zero, negative, sub-paise, and invalid dates
  assert.equal(
    applyAddTransaction(txs, {
      date: TODAY,
      type: 'expense',
      category: 'Food',
      amount: 0,
      note: 'Zero',
    }).ok,
    false
  );
  assert.equal(
    applyAddTransaction(txs, {
      date: TODAY,
      type: 'income',
      category: 'Gift',
      amount: -50,
      note: 'Negative',
    }).ok,
    false
  );
  assert.equal(
    applyAddTransaction(txs, {
      date: TODAY,
      type: 'expense',
      category: 'Food',
      amount: 0.001,
      note: 'Sub-paise',
    }).ok,
    false
  );
  assert.equal(
    applyAddTransaction(txs, {
      date: '2025-02-29',
      type: 'expense',
      category: 'Food',
      amount: 10,
      note: 'Invalid leap date',
    }).ok,
    false
  );

  // Add realistic transactions, edit one (must replace, never duplicate), then delete
  txs = applyAddTransaction(txs, {
    date: TODAY,
    type: 'income',
    category: 'Salary',
    amount: 100.1,
    note: 'Stipend',
  }).transactions!;
  txs = applyAddTransaction(txs, {
    date: TODAY,
    type: 'income',
    category: 'Business',
    amount: 200.2,
    note: 'Design gig',
  }).transactions!;
  txs = applyAddTransaction(txs, {
    date: TODAY,
    type: 'expense',
    category: 'Shopping',
    amount: 300.3,
    note: 'Sneakers',
  }).transactions!;

  totals = computeFinancialTotals(txs, []);
  assert.equal(totals.totalIncome, 300.6);
  assert.equal(totals.totalExpenses, 300.6);
  assert.equal(totals.currentBalance, 0);

  // Edit sneakers expense from 300.30 to 150.15 and verify single replacement
  const sneakers = txs.find((t) => t.note === 'Sneakers')!;
  const beforeCount = txs.length;
  const updated = applyUpdateTransaction(txs, sneakers.id, {
    date: TODAY,
    type: 'expense',
    category: 'Shopping',
    amount: 150.15,
    note: 'Sneakers on sale',
  });
  assert.equal(updated.ok, true);
  txs = updated.transactions!;
  assert.equal(txs.length, beforeCount);

  totals = computeFinancialTotals(txs, []);
  assert.equal(totals.totalIncome, 300.6);
  assert.equal(totals.totalExpenses, 150.45);
  assert.equal(totals.currentBalance, 150.15);

  // Delete sneakers and verify immediate recalculation
  txs = applyDeleteTransaction(txs, sneakers.id);
  totals = computeFinancialTotals(txs, []);
  assert.equal(totals.totalIncome, 300.6);
  assert.equal(totals.totalExpenses, 0.3);
  assert.equal(totals.currentBalance, 300.3);
});

test('F2. Dashboard, Analytics, and Transactions consistency + Savings Rate edge cases', () => {
  const txs: Transaction[] = [
    {
      id: 'tx-1',
      date: '2026-05-20',
      type: 'income',
      category: 'Salary',
      amount: 1200.5,
      note: 'May stipend',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-2',
      date: '2026-05-25',
      type: 'expense',
      category: 'Education',
      amount: 300.25,
      note: 'Textbooks',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-3',
      date: '2026-06-05',
      type: 'income',
      category: 'Pocket Money',
      amount: 2000,
      note: 'June pocket money',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-4',
      date: '2026-06-10',
      type: 'expense',
      category: 'Food',
      amount: 500,
      note: 'Cafeteria',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-5',
      date: '2026-06-15',
      type: 'expense',
      category: 'Travel',
      amount: 250.25,
      note: 'Metro pass',
      createdAt: CREATED_AT,
    },
  ];
  const goals: SavingsGoal[] = [
    {
      id: 'g-1',
      name: 'Laptop Fund',
      targetAmount: 5000,
      allocatedAmount: 800,
      targetDate: '2026-07-15',
      createdAt: '2026-06-01',
    },
  ];

  const totals = computeFinancialTotals(txs, goals);
  assert.equal(totals.totalIncome, 3200.5);
  assert.equal(totals.totalExpenses, 1050.5);
  assert.equal(totals.currentBalance, 2150);
  assert.equal(totals.totalAllocatedSavings, 800);
  assert.equal(totals.availableToAllocate, 1350);

  // Dashboard all-time summary matches Totals
  const allPeriod = computePeriodSummary(txs);
  assert.equal(allPeriod.income, totals.totalIncome);
  assert.equal(allPeriod.expenses, totals.totalExpenses);
  assert.equal(allPeriod.net, totals.currentBalance);
  assert.equal(allPeriod.savingsRatePct, 67.2);

  // Dashboard current month summary matches Analytics monthlySummary identically
  const juneTxs = txs.filter((tx) => tx.date.startsWith('2026-06'));
  const juneSummary = computePeriodSummary(juneTxs);
  const analytics = computeAnalyticsDatasets(txs, goals, TODAY);

  assert.equal(analytics.monthlySummary.income, juneSummary.income);
  assert.equal(analytics.monthlySummary.expenses, juneSummary.expenses);
  assert.equal(analytics.monthlySummary.net, juneSummary.net);
  assert.equal(analytics.monthlySummary.savingsRatePct, juneSummary.savingsRatePct);

  // Category breakdown sum matches totalExpenses
  const catSum = roundCurrency(
    analytics.categoryBreakdown.reduce((acc, item) => acc + item.amount, 0)
  );
  assert.equal(catSum, totals.totalExpenses);

  // Final cumulative savingsTrend balance matches Current Balance
  assert.equal(
    analytics.savingsTrend[analytics.savingsTrend.length - 1].balance,
    totals.currentBalance
  );

  // Zero-income & negative-net safety: never NaN or Infinity
  assert.equal(computeSavingsRatePct(0, 500), 0);
  assert.equal(computeSavingsRatePct(500, 900), 0);
  const zeroSummary = computePeriodSummary([]);
  assert.equal(Number.isFinite(zeroSummary.savingsRatePct), true);
  assert.equal(zeroSummary.savingsRatePct, 0);
});

test('F3. Monthly & date-wise boundaries: year crossover, leap year, chronological sorting, and negative cumulative trend', () => {
  assert.equal(isValidLocalDate('2024-02-29'), true);
  assert.equal(isValidLocalDate('2025-02-29'), false);
  assert.equal(daysBetweenLocalDates('2024-02-28', '2024-03-01'), 2);
  assert.equal(daysBetweenLocalDates('2025-02-28', '2025-03-01'), 1);
  assert.equal(daysBetweenLocalDates('2025-12-31', '2026-01-01'), 1);

  // Deliberately unsorted input across year boundary + leap date
  const txs: Transaction[] = [
    {
      id: 'tx-jan',
      date: '2026-01-01',
      type: 'expense',
      category: 'Food',
      amount: 120,
      note: 'New Year lunch',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-dec',
      date: '2025-12-31',
      type: 'income',
      category: 'Gift',
      amount: 100,
      note: 'Year-end gift',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-leap',
      date: '2024-02-29',
      type: 'expense',
      category: 'Education',
      amount: 50,
      note: 'Leap day purchase',
      createdAt: CREATED_AT,
    },
  ];

  // Budget in Jan 2026 must isolate only 2026-01 expenses (120), ignoring 2025-12 and 2024-02
  const janBudget = computeBudgetSummary(txs, 500, '2026-01-15');
  assert.equal(janBudget.currentMonthSpent, 120);
  assert.equal(janBudget.remainingBudget, 380);

  // Cashflow & Analytics sort chronologically even if transactions array is out-of-order
  const cashflow = computeCashflowSeries(txs, 'all', '2026-01-02');
  assert.deepEqual(
    cashflow.map((p) => p.date),
    ['2024-02-29', '2025-12-31', '2026-01-01']
  );

  const analytics = computeAnalyticsDatasets(txs, [], '2026-01-15');
  // 2024-02: -50, 2025-12: +100 -> +50, 2026-01: -120 -> -70 (must preserve negative balance, not clamp to 0)
  assert.deepEqual(
    analytics.savingsTrend.map((p) => p.balance),
    [-50, 50, -70]
  );
  assert.equal(
    analytics.savingsTrend[analytics.savingsTrend.length - 1].balance,
    computeFinancialTotals(txs, []).currentBalance
  );
});

test('F4. Budget calculations: exact 80% warning threshold, negative remaining on overrun, and zero budget handling', () => {
  const makeExpense = (amount: number): Transaction[] => [
    {
      id: 'e-1',
      date: TODAY,
      type: 'expense',
      category: 'Shopping',
      amount,
      note: 'Spend',
      createdAt: CREATED_AT,
    },
  ];

  // 79.9% (799 of 1000) -> healthy, NOT warning
  const below80 = computeBudgetSummary(makeExpense(799), 1000, TODAY);
  assert.equal(below80.utilizationPct, 79.9);
  assert.equal(below80.remainingBudget, 201);
  assert.equal(below80.status, 'healthy');

  // 79.67% (2390 of 3000) previously rounded to 80% in status check; now stays healthy
  const edge7967 = computeBudgetSummary(makeExpense(2390), 3000, TODAY);
  assert.equal(edge7967.utilizationPct, 79.7);
  assert.equal(edge7967.status, 'healthy');

  // Exact 80.0% -> warning
  const at80 = computeBudgetSummary(makeExpense(800), 1000, TODAY);
  assert.equal(at80.utilizationPct, 80);
  assert.equal(at80.remainingBudget, 200);
  assert.equal(at80.status, 'warning');

  // Exceeded budget -> remainingBudget MUST be negative, never positive
  const exceeded = computeBudgetSummary(makeExpense(2500.75), 2000, TODAY);
  assert.equal(exceeded.currentMonthSpent, 2500.75);
  assert.equal(exceeded.remainingBudget, -500.75);
  assert.equal(exceeded.utilizationPct, 125);
  assert.equal(exceeded.status, 'exceeded');

  // Zero budget -> safe unset state without NaN/Infinity
  const unset = computeBudgetSummary(makeExpense(500), 0, TODAY);
  assert.equal(unset.status, 'unset');
  assert.equal(unset.utilizationPct, 0);
  assert.equal(unset.remainingBudget, 0);
  assert.equal(unset.currentMonthSpent, 500);
});

test('F5. Savings Goals: 2-decimal daily savings, multi-goal independence, overdue/due-today/completed, edit & delete', () => {
  const txs: Transaction[] = [
    {
      id: 'tx-inc',
      date: TODAY,
      type: 'income',
      category: 'Salary',
      amount: 5000,
      note: 'Allowance',
      createdAt: CREATED_AT,
    },
  ];
  let goals: SavingsGoal[] = [];

  goals = applyAddGoal(
    goals,
    { name: 'Headphones', targetAmount: 1000, targetDate: shiftLocalDate(TODAY, 30) },
    TODAY
  ).goals!;
  goals = applyAddGoal(
    goals,
    { name: 'Exam Fee', targetAmount: 1500, targetDate: TODAY },
    TODAY
  ).goals!;
  goals = applyAddGoal(
    goals,
    { name: 'Trip', targetAmount: 2000, targetDate: shiftLocalDate(TODAY, -4) },
    TODAY
  ).goals!;

  const headphones = goals.find((g) => g.name === 'Headphones')!;
  const examFee = goals.find((g) => g.name === 'Exam Fee')!;
  const trip = goals.find((g) => g.name === 'Trip')!;

  // 1000 / 30 = 33.33 (2-decimal exact rounding)
  assert.equal(computeGoalMetrics(headphones, TODAY).dailySavingsRequired, 33.33);
  assert.equal(computeGoalMetrics(examFee, TODAY).daysRemaining, 0);
  assert.equal(computeGoalMetrics(examFee, TODAY).dailySavingsRequired, 1500);
  assert.equal(computeGoalMetrics(trip, TODAY).isOverdue, true);
  assert.equal(computeGoalMetrics(trip, TODAY).status, 'overdue');

  // Allocate across two goals independently
  goals = applyAllocateToGoal(txs, goals, headphones.id, 1000).goals!;
  goals = applyAllocateToGoal(txs, goals, examFee.id, 500).goals!;

  const totalsAfterAlloc = computeFinancialTotals(txs, goals);
  assert.equal(totalsAfterAlloc.totalExpenses, 0); // allocations are never expenses
  assert.equal(totalsAfterAlloc.currentBalance, 5000);
  assert.equal(totalsAfterAlloc.totalAllocatedSavings, 1500);
  assert.equal(totalsAfterAlloc.availableToAllocate, 3500);
  assert.equal(totalsAfterAlloc.completedGoalsCount, 1);
  assert.equal(totalsAfterAlloc.activeGoalsCount, 2);

  const completedMetrics = computeGoalMetrics(
    goals.find((g) => g.id === headphones.id)!,
    TODAY
  );
  assert.equal(completedMetrics.isCompleted, true);
  assert.equal(completedMetrics.percentCompleted, 100);
  assert.equal(completedMetrics.remainingAmount, 0);
  assert.equal(completedMetrics.dailySavingsRequired, 0);

  // Edit goal target & date: preserves allocation and updates metrics immediately
  goals = applyUpdateGoal(goals, examFee.id, {
    name: 'Exam Fee',
    targetAmount: 2000,
    targetDate: shiftLocalDate(TODAY, 10),
  }).goals!;
  const editedExam = goals.find((g) => g.id === examFee.id)!;
  assert.equal(editedExam.allocatedAmount, 500);
  assert.equal(computeGoalMetrics(editedExam, TODAY).remainingAmount, 1500);
  assert.equal(computeGoalMetrics(editedExam, TODAY).dailySavingsRequired, 150);

  // Deleting a goal releases its allocation cleanly
  goals = applyDeleteGoal(goals, headphones.id);
  const totalsAfterDelete = computeFinancialTotals(txs, goals);
  assert.equal(totalsAfterDelete.totalAllocatedSavings, 500);
  assert.equal(totalsAfterDelete.availableToAllocate, 4500);
});

test('F6. Smart Alerts & Money Coach: derived from real data with zero contradictory alerts', () => {
  // Case A: Overdue goal + reduced weekly spending + zero availableToAllocate -> NO contradictory "Move money" or "on track"
  const txsA: Transaction[] = [
    {
      id: 'tx-inc',
      date: shiftLocalDate(TODAY, -10),
      type: 'income',
      category: 'Salary',
      amount: 1000,
      note: 'Allowance',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-last-week',
      date: shiftLocalDate(TODAY, -7),
      type: 'expense',
      category: 'Food',
      amount: 500,
      note: 'Last week food',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-this-week',
      date: TODAY,
      type: 'expense',
      category: 'Food',
      amount: 100,
      note: 'Today snack',
      createdAt: CREATED_AT,
    },
  ];
  const goalsA: SavingsGoal[] = [
    {
      id: 'g-overdue',
      name: 'Overdue Bike',
      targetAmount: 1000,
      allocatedAmount: 400, // Uses 100% of remaining 400 balance -> availableToAllocate = 0
      targetDate: shiftLocalDate(TODAY, -2),
      createdAt: shiftLocalDate(TODAY, -20),
    },
    {
      id: 'g-behind',
      name: 'Books Fund',
      targetAmount: 1000,
      allocatedAmount: 0, // 8 days elapsed of 10 -> expected ~80%, actual 0% -> behind schedule
      targetDate: shiftLocalDate(TODAY, 2),
      createdAt: shiftLocalDate(TODAY, -8),
    },
  ];

  const alertsA = computeSmartAlerts(txsA, goalsA, { ...DEFAULT_SETTINGS, monthlyBudget: 500 }, TODAY);
  const tipsA = computeMoneyCoachTips(txsA, goalsA, { ...DEFAULT_SETTINGS, monthlyBudget: 500 }, TODAY);

  // Must emit low-available-balance (since availableToAllocate === 0), NOT negative-balance or over-allocated
  assert.ok(alertsA.some((a) => a.id === 'low-available-balance'));
  assert.equal(alertsA.some((a) => a.id === 'negative-balance'), false);
  assert.equal(alertsA.some((a) => a.id === 'over-allocated'), false);
  // Must emit overdue alert and behind-schedule alert
  assert.ok(alertsA.some((a) => a.id === 'goal-overdue-g-overdue'));
  assert.ok(alertsA.some((a) => a.id === 'goal-pace-g-behind' && a.title.includes('Behind schedule')));
  // Budget is 600 spent / 500 budget -> budget-exceeded
  assert.ok(alertsA.some((a) => a.id === 'budget-exceeded'));

  const reducedTip = tipsA.find((t) => t.id === 'coach-reduced-spending');
  assert.ok(reducedTip);
  assert.equal(reducedTip!.actionHint.includes('Move ₹'), false);
  assert.ok(tipsA.some((t) => t.id === 'coach-goal-overdue-g-overdue'));
  assert.equal(
    tipsA.some((t) => t.message.includes('on track')),
    false
  );

  // Case B: Negative balance with zero goals & no-spend streak across 3 days
  const txsB: Transaction[] = [
    {
      id: 'tx-b1',
      date: shiftLocalDate(TODAY, -5),
      type: 'income',
      category: 'Gift',
      amount: 200,
      note: 'Gift',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-b2',
      date: shiftLocalDate(TODAY, -3),
      type: 'expense',
      category: 'Shopping',
      amount: 500,
      note: 'Overspent',
      createdAt: CREATED_AT,
    },
  ];
  const streakB = computeNoSpendStreak(txsB, TODAY);
  assert.equal(streakB.currentStreak, 3); // -2, -1, today (0) = 3 days
  const totalsB = computeFinancialTotals(txsB, []);
  assert.equal(totalsB.overAllocatedAmount, 0);
  assert.equal(totalsB.currentBalance, -300);

  const alertsB = computeSmartAlerts(txsB, [], DEFAULT_SETTINGS, TODAY);
  assert.ok(alertsB.some((a) => a.id === 'negative-balance'));
  assert.equal(alertsB.some((a) => a.id === 'over-allocated'), false);
  assert.equal(alertsB.some((a) => a.id === 'low-available-balance'), false);
  const tipsB = computeMoneyCoachTips(txsB, [], DEFAULT_SETTINGS, TODAY);
  assert.ok(tipsB.some((t) => t.id === 'coach-rebuild-balance'));
  assert.ok(tipsB.some((t) => t.id === 'coach-streak'));
});

test('F7. UI Views render accurate central-engine figures (negative remaining budget, empty state, zero NaN/Infinity)', () => {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const txs: Transaction[] = [
    {
      id: 'ui-1',
      date: todayStr,
      type: 'income',
      category: 'Pocket Money',
      amount: 2000,
      note: 'Allowance',
      createdAt: `${todayStr}T09:00:00.000Z`,
    },
    {
      id: 'ui-2',
      date: todayStr,
      type: 'expense',
      category: 'Food',
      amount: 2500.5,
      note: 'Group dinner',
      createdAt: `${todayStr}T10:00:00.000Z`,
    },
  ];
  const goals: SavingsGoal[] = [
    {
      id: 'ui-g1',
      name: 'Emergency Fund',
      targetAmount: 1000,
      allocatedAmount: 0,
      targetDate: shiftLocalDate(todayStr, 30),
      createdAt: todayStr,
    },
  ];
  const settings: AppSettings = {
    monthlyBudget: 2000,
    theme: 'light',
    currencyDisplay: 'INR_IN',
  };

  const storage = createMemoryStorage({
    [STORAGE_KEYS.INITIALIZED]: '1',
    [STORAGE_KEYS.TRANSACTIONS]: JSON.stringify(txs),
    [STORAGE_KEYS.GOALS]: JSON.stringify(goals),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify(settings),
  });

  const cleanup = installTestBrowserEnv(storage);
  try {
    const dashboardHtml = renderToStaticMarkup(
      React.createElement(FinanceProvider, {
        children: React.createElement(DashboardView, {
          onNavigate: () => {},
          onAddTransaction: () => {},
          onEditTransaction: () => {},
          onRequestClearDemo: () => {},
        }),
      })
    );
    const analyticsHtml = renderToStaticMarkup(
      React.createElement(FinanceProvider, {
        children: React.createElement(AnalyticsView),
      })
    );
    const transactionsHtml = renderToStaticMarkup(
      React.createElement(FinanceProvider, {
        children: React.createElement(TransactionsView),
      })
    );
    const goalsHtml = renderToStaticMarkup(
      React.createElement(FinanceProvider, {
        children: React.createElement(GoalsView),
      })
    );
    const coachHtml = renderToStaticMarkup(
      React.createElement(FinanceProvider, {
        children: React.createElement(CoachView),
      })
    );

    // Budget exceeded: Remaining card must show negative -₹500.50, never positive
    assert.ok(dashboardHtml.includes('-₹500.50'));
    assert.ok(dashboardHtml.includes('Budget exceeded by ₹500.50'));
    assert.ok(transactionsHtml.includes('₹2,500.50'));
    assert.ok(analyticsHtml.includes('₹2,000'));
    assert.ok(goalsHtml.includes('₹33.33/day'));
    assert.ok(
      coachHtml.includes('Negative Current Balance') ||
        coachHtml.includes('Monthly Budget Exceeded')
    );

    for (const html of [dashboardHtml, analyticsHtml, transactionsHtml, goalsHtml, coachHtml]) {
      assert.equal(html.includes('NaN'), false);
      assert.equal(html.includes('Infinity'), false);
    }
  } finally {
    cleanup();
  }
});
