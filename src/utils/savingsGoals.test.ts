import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GoalsView } from '../components/GoalsView';
import { FinanceProvider } from '../context/FinanceContext';
import type { AppSettings, SavingsGoal, Transaction } from '../types/finance';
import { getTodayLocalDate, shiftLocalDate } from './date';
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
  computeFinancialTotals,
  computeGoalMetrics,
  computeSmartAlerts,
  roundCurrency,
} from './financeEngine';

const DEFAULT_SETTINGS: AppSettings = {
  monthlyBudget: 3000,
  currencyDisplay: 'INR_IN',
  theme: 'dark',
};

const TODAY = '2026-06-15';

test('1. Exact reference scenario: Current Balance ₹900, Allocated ₹500, Available ₹400, Goal ₹2,000 -> 25%', () => {
  const transactions: Transaction[] = [
    {
      id: 'tx-in',
      date: TODAY,
      type: 'income',
      category: 'Pocket Money',
      amount: 1000,
      note: 'Allowance',
      createdAt: `${TODAY}T09:00:00`,
    },
    {
      id: 'tx-out',
      date: TODAY,
      type: 'expense',
      category: 'Food',
      amount: 100,
      note: 'Snacks',
      createdAt: `${TODAY}T10:00:00`,
    },
  ];
  const targetDate = shiftLocalDate(TODAY, 15);
  const goals: SavingsGoal[] = [
    {
      id: 'goal-1',
      name: 'Headphones',
      targetAmount: 2000,
      allocatedAmount: 500,
      targetDate,
      createdAt: TODAY,
    },
  ];

  const totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.totalIncome, 1000);
  assert.equal(totals.totalExpenses, 100);
  assert.equal(totals.currentBalance, 900);
  assert.equal(totals.totalAllocatedSavings, 500);
  assert.equal(totals.availableToAllocate, 400);
  assert.equal(totals.overAllocatedAmount, 0);

  const metrics = computeGoalMetrics(goals[0], TODAY);
  assert.equal(metrics.remainingAmount, 1500);
  assert.equal(metrics.percentCompleted, 25);
  assert.equal(metrics.daysRemaining, 15);
  assert.equal(metrics.dailySavingsRequired, 100);
  assert.equal(metrics.isCompleted, false);
  assert.equal(metrics.isOverdue, false);
});

test('2. Adding Money In and Money Out updates income, expenses, balance, available pool, and alerts', () => {
  let transactions: Transaction[] = [];
  let goals: SavingsGoal[] = [];

  const addIn = applyAddTransaction(transactions, {
    date: TODAY,
    type: 'income',
    category: 'Pocket Money',
    amount: 1500,
    note: 'Stipend',
  });
  assert.equal(addIn.ok, true);
  transactions = addIn.transactions!;

  const goalRes = applyAddGoal(
    goals,
    { name: 'Tablet', targetAmount: 2000, targetDate: shiftLocalDate(TODAY, 10) },
    TODAY
  );
  assert.equal(goalRes.ok, true);
  goals = goalRes.goals!;
  const goalId = goals[0].id;

  const allocRes = applyAllocateToGoal(transactions, goals, goalId, 1000);
  assert.equal(allocRes.ok, true);
  goals = allocRes.goals!;

  let totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.currentBalance, 1500);
  assert.equal(totals.totalAllocatedSavings, 1000);
  assert.equal(totals.availableToAllocate, 500);

  // Add Money Out of ₹800 -> Current Balance drops to ₹700, below ₹1,000 allocated!
  const addOut = applyAddTransaction(transactions, {
    date: TODAY,
    type: 'expense',
    category: 'Shopping',
    amount: 800,
    note: 'Books',
  });
  assert.equal(addOut.ok, true);
  transactions = addOut.transactions!;

  totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.totalIncome, 1500);
  assert.equal(totals.totalExpenses, 800);
  assert.equal(totals.currentBalance, 700);
  assert.equal(totals.availableToAllocate, 0);
  assert.equal(totals.overAllocatedAmount, 300);

  let alerts = computeSmartAlerts(transactions, goals, DEFAULT_SETTINGS, TODAY);
  const overAlert = alerts.find((a) => a.id === 'over-allocated');
  assert.ok(overAlert, 'Over-allocated alert must trigger when balance < allocated');
  assert.match(overAlert.message, /₹300/);

  // Add Money In of ₹600 -> Current Balance rises to ₹1,300, clearing deficit and restoring ₹300 available
  const addIn2 = applyAddTransaction(transactions, {
    date: TODAY,
    type: 'income',
    category: 'Gift',
    amount: 600,
    note: 'Bonus',
  });
  assert.equal(addIn2.ok, true);
  transactions = addIn2.transactions!;

  totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.currentBalance, 1300);
  assert.equal(totals.availableToAllocate, 300);
  assert.equal(totals.overAllocatedAmount, 0);

  alerts = computeSmartAlerts(transactions, goals, DEFAULT_SETTINGS, TODAY);
  assert.equal(
    alerts.find((a) => a.id === 'over-allocated'),
    undefined,
    'Over-allocated alert must clear once balance covers allocations'
  );
});

test('3. Editing or deleting transactions updates balance and available pool immediately', () => {
  let transactions: Transaction[] = [
    {
      id: 'tx-1',
      date: TODAY,
      type: 'income',
      category: 'Pocket Money',
      amount: 1000,
      note: 'Initial',
      createdAt: `${TODAY}T08:00:00`,
    },
    {
      id: 'tx-2',
      date: TODAY,
      type: 'expense',
      category: 'Food',
      amount: 300,
      note: 'Lunch',
      createdAt: `${TODAY}T12:00:00`,
    },
  ];
  const goals: SavingsGoal[] = [
    {
      id: 'g-1',
      name: 'Cycle',
      targetAmount: 2000,
      allocatedAmount: 400,
      targetDate: shiftLocalDate(TODAY, 20),
      createdAt: TODAY,
    },
  ];

  // Edit expense from ₹300 to ₹100 -> Current Balance goes ₹700 -> ₹900; Available goes ₹300 -> ₹500
  const edited = applyUpdateTransaction(transactions, 'tx-2', {
    date: TODAY,
    type: 'expense',
    category: 'Food',
    amount: 100,
    note: 'Corrected Lunch',
  });
  assert.equal(edited.ok, true);
  transactions = edited.transactions!;

  let totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.currentBalance, 900);
  assert.equal(totals.availableToAllocate, 500);

  // Delete expense tx-2 -> Current Balance becomes ₹1,000; Available becomes ₹600
  transactions = applyDeleteTransaction(transactions, 'tx-2');
  totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.totalExpenses, 0);
  assert.equal(totals.currentBalance, 1000);
  assert.equal(totals.availableToAllocate, 600);
});

test('4. Multiple savings goals never double-count allocated money and deleting/withdrawing releases funds cleanly', () => {
  const transactions: Transaction[] = [
    {
      id: 'tx-1',
      date: TODAY,
      type: 'income',
      category: 'Salary',
      amount: 1000,
      note: '',
      createdAt: `${TODAY}T08:00:00`,
    },
  ];
  let goals: SavingsGoal[] = [
    {
      id: 'g-1',
      name: 'Goal A',
      targetAmount: 600,
      allocatedAmount: 0,
      targetDate: shiftLocalDate(TODAY, 10),
      createdAt: TODAY,
    },
    {
      id: 'g-2',
      name: 'Goal B',
      targetAmount: 600,
      allocatedAmount: 0,
      targetDate: shiftLocalDate(TODAY, 10),
      createdAt: TODAY,
    },
  ];

  // Allocate ₹600 to Goal A (completes Goal A!)
  let res = applyAllocateToGoal(transactions, goals, 'g-1', 600);
  assert.equal(res.ok, true);
  goals = res.goals!;

  let totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.totalAllocatedSavings, 600);
  assert.equal(totals.availableToAllocate, 400);
  assert.equal(totals.completedGoalsCount, 1);
  assert.equal(totals.activeGoalsCount, 1);

  // Attempt to allocate ₹500 to Goal B when only ₹400 remains -> must FAIL (prevents double-counting)
  res = applyAllocateToGoal(transactions, goals, 'g-2', 500);
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /Only ₹400 is available/);

  // Allocate remaining ₹400 to Goal B -> succeeds, available becomes ₹0
  res = applyAllocateToGoal(transactions, goals, 'g-2', 400);
  assert.equal(res.ok, true);
  goals = res.goals!;
  totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.totalAllocatedSavings, 1000);
  assert.equal(totals.availableToAllocate, 0);

  // Withdraw ₹150 from Goal B -> allocated drops to ₹850, available rises to ₹150
  res = applyAllocateToGoal(transactions, goals, 'g-2', -150);
  assert.equal(res.ok, true);
  goals = res.goals!;
  totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.totalAllocatedSavings, 850);
  assert.equal(totals.availableToAllocate, 150);

  // Delete Goal A (had ₹600) -> allocated drops to ₹250, available rises to ₹750
  goals = applyDeleteGoal(goals, 'g-1');
  totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.totalAllocatedSavings, 250);
  assert.equal(totals.availableToAllocate, 750);
});

test('5. Rejects negative, zero, sub-paise, NaN, over-available, and over-withdrawn allocations', () => {
  const transactions: Transaction[] = [
    {
      id: 'tx-1',
      date: TODAY,
      type: 'income',
      category: 'Pocket Money',
      amount: 500,
      note: '',
      createdAt: `${TODAY}T08:00:00`,
    },
  ];
  const goals: SavingsGoal[] = [
    {
      id: 'g-1',
      name: 'Trip',
      targetAmount: 1000,
      allocatedAmount: 200,
      targetDate: shiftLocalDate(TODAY, 20),
      createdAt: TODAY,
    },
  ];

  // Available is ₹300, Goal allocated is ₹200
  assert.equal(applyAllocateToGoal(transactions, goals, 'g-1', 0).ok, false);
  assert.equal(applyAllocateToGoal(transactions, goals, 'g-1', 0.001).ok, false);
  assert.equal(applyAllocateToGoal(transactions, goals, 'g-1', Number.NaN).ok, false);
  assert.equal(applyAllocateToGoal(transactions, goals, 'g-1', Number.POSITIVE_INFINITY).ok, false);
  assert.equal(applyAllocateToGoal(transactions, goals, 'g-1', 300.001).ok, false);
  assert.equal(applyAllocateToGoal(transactions, goals, 'g-1', 300.01).ok, false);
  assert.equal(applyAllocateToGoal(transactions, goals, 'g-1', -200.01).ok, false);
  assert.equal(applyAllocateToGoal(transactions, goals, 'g-1', -200.001).ok, false);
  assert.equal(applyAllocateToGoal(transactions, goals, 'missing', 50).ok, false);

  // Exact boundary deposit and withdrawal must succeed
  const exactDeposit = applyAllocateToGoal(transactions, goals, 'g-1', 300);
  assert.equal(exactDeposit.ok, true);
  assert.equal(exactDeposit.goals![0].allocatedAmount, 500);

  const exactWithdraw = applyAllocateToGoal(transactions, goals, 'g-1', -200);
  assert.equal(exactWithdraw.ok, true);
  assert.equal(exactWithdraw.goals![0].allocatedAmount, 0);
});

test('6. Changing goal target date immediately updates daily savings needed and Smart Alerts', () => {
  const transactions: Transaction[] = [
    {
      id: 'tx-1',
      date: TODAY,
      type: 'income',
      category: 'Pocket Money',
      amount: 1000,
      note: '',
      createdAt: `${TODAY}T08:00:00`,
    },
  ];
  let goals: SavingsGoal[] = [
    {
      id: 'g-1',
      name: 'Camera',
      targetAmount: 2000,
      allocatedAmount: 500,
      targetDate: shiftLocalDate(TODAY, 30),
      createdAt: TODAY,
    },
  ];

  // Initially 30 days left -> ₹1,500 / 30 = ₹50/day
  let metrics = computeGoalMetrics(goals[0], TODAY);
  assert.equal(metrics.dailySavingsRequired, 50);
  let alerts = computeSmartAlerts(transactions, goals, DEFAULT_SETTINGS, TODAY);
  let paceAlert = alerts.find((a) => a.id === 'goal-pace-g-1');
  assert.ok(paceAlert);
  assert.equal(paceAlert.title, 'Camera: 30 days left');
  assert.match(paceAlert.message, /₹50\/day/);
  assert.equal(paceAlert.severity, 'info');

  // Change target date to 5 days from today -> ₹1,500 / 5 = ₹300/day, warning severity
  const updated = applyUpdateGoal(goals, 'g-1', {
    name: 'Camera',
    targetAmount: 2000,
    targetDate: shiftLocalDate(TODAY, 5),
  });
  assert.equal(updated.ok, true);
  goals = updated.goals!;

  metrics = computeGoalMetrics(goals[0], TODAY);
  assert.equal(metrics.daysRemaining, 5);
  assert.equal(metrics.dailySavingsRequired, 300);

  alerts = computeSmartAlerts(transactions, goals, DEFAULT_SETTINGS, TODAY);
  paceAlert = alerts.find((a) => a.id === 'goal-pace-g-1');
  assert.ok(paceAlert);
  assert.equal(paceAlert.title, 'Camera: 5 days left');
  assert.match(paceAlert.message, /₹300\/day/);
  assert.equal(paceAlert.severity, 'warning');

  // Change target date to TODAY -> Due today alert
  const dueToday = applyUpdateGoal(goals, 'g-1', {
    name: 'Camera',
    targetAmount: 2000,
    targetDate: TODAY,
  });
  goals = dueToday.goals!;
  alerts = computeSmartAlerts(transactions, goals, DEFAULT_SETTINGS, TODAY);
  paceAlert = alerts.find((a) => a.id === 'goal-pace-g-1');
  assert.ok(paceAlert);
  assert.equal(paceAlert.title, 'Camera: Due today');
  assert.match(paceAlert.message, /₹1,500 today/);

  // Change target date to past -> Overdue alert
  const overdue = applyUpdateGoal(goals, 'g-1', {
    name: 'Camera',
    targetAmount: 2000,
    targetDate: shiftLocalDate(TODAY, -2),
  });
  goals = overdue.goals!;
  alerts = computeSmartAlerts(transactions, goals, DEFAULT_SETTINGS, TODAY);
  const overdueAlert = alerts.find((a) => a.id === 'goal-overdue-g-1');
  assert.ok(overdueAlert);
  assert.equal(overdueAlert.severity, 'danger');
});

test('7. Negative current balance reports full overAllocatedAmount shortfall and handles decimal paise cleanly', () => {
  const transactions: Transaction[] = [
    {
      id: 'tx-in',
      date: TODAY,
      type: 'income',
      category: 'Pocket Money',
      amount: 100.1,
      note: '',
      createdAt: `${TODAY}T08:00:00`,
    },
    {
      id: 'tx-in2',
      date: TODAY,
      type: 'income',
      category: 'Pocket Money',
      amount: 200.2,
      note: '',
      createdAt: `${TODAY}T08:05:00`,
    },
    {
      id: 'tx-out',
      date: TODAY,
      type: 'expense',
      category: 'Food',
      amount: 500.3,
      note: '',
      createdAt: `${TODAY}T09:00:00`,
    },
  ];
  const goals: SavingsGoal[] = [
    {
      id: 'g-1',
      name: 'Precision Goal',
      targetAmount: 1000,
      allocatedAmount: 500,
      targetDate: shiftLocalDate(TODAY, 10),
      createdAt: TODAY,
    },
    {
      id: 'g-2',
      name: 'Nearly Done',
      targetAmount: 1000,
      allocatedAmount: 999,
      targetDate: shiftLocalDate(TODAY, 10),
      createdAt: TODAY,
    },
  ];

  // Current Balance = 300.30 - 500.30 = -200.00; Allocated = 1,499; Full shortfall = 1,699
  const totals = computeFinancialTotals(transactions, goals);
  assert.equal(totals.totalIncome, 300.3);
  assert.equal(totals.totalExpenses, 500.3);
  assert.equal(totals.currentBalance, -200);
  assert.equal(totals.totalAllocatedSavings, 1499);
  assert.equal(totals.availableToAllocate, 0);
  assert.equal(totals.overAllocatedAmount, 1699);

  // Goal at ₹999 / ₹1,000 is not complete, so percentCompleted must clamp to 99%, not 100%
  const nearMetrics = computeGoalMetrics(goals[1], TODAY);
  assert.equal(nearMetrics.isCompleted, false);
  assert.equal(nearMetrics.percentCompleted, 99);
  assert.equal(roundCurrency(0.1 + 0.2), 0.3);
});

test('8. GoalsView renders inline calculation explanations without needing to open Add Savings modal', () => {
  const store = new Map<string, string>();
  const today = getTodayLocalDate();
  store.set('moneywise_initialized_v1', 'true');
  store.set(
    'moneywise_transactions_v1',
    JSON.stringify([
      {
        id: 'tx-1',
        date: today,
        type: 'income',
        category: 'Pocket Money',
        amount: 1000,
        note: '',
        createdAt: `${today}T09:00:00`,
      },
      {
        id: 'tx-2',
        date: today,
        type: 'expense',
        category: 'Food',
        amount: 100,
        note: '',
        createdAt: `${today}T10:00:00`,
      },
    ])
  );
  store.set(
    'moneywise_goals_v1',
    JSON.stringify([
      {
        id: 'g-1',
        name: 'Test Goal',
        targetAmount: 2000,
        allocatedAmount: 500,
        targetDate: shiftLocalDate(today, 15),
        createdAt: today,
      },
    ])
  );
  store.set('moneywise_settings_v1', JSON.stringify(DEFAULT_SETTINGS));

  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };

  try {
    const html = renderToStaticMarkup(
      React.createElement(FinanceProvider, null, React.createElement(GoalsView))
    );
    assert.match(html, /Total Income − Total Expenses/);
    assert.match(html, /Total manually assigned across 1 savings goal/);
    assert.match(html, /Current Balance − Allocated to Goals/);
    assert.match(html, /Target − Allocated/);
    assert.match(html, /Remaining ÷ Days left/);
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    }
  }
});
