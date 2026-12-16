import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DashboardView } from '../components/DashboardView';
import { GoalsView } from '../components/GoalsView';
import { FinanceProvider } from '../context/FinanceContext';
import type { AppSettings, SavingsGoal, Transaction } from '../types/finance';
import { shiftLocalDate } from './date';
import { computeFinancialTotals } from './financeEngine';
import {
  computeSavingsMilestones,
  computeWhatIfSimulation,
} from './milestonesAndSimulator';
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

const TODAY = '2026-06-15';
const CREATED_AT = `${TODAY}T09:00:00.000Z`;
const DEFAULT_SETTINGS: AppSettings = {
  monthlyBudget: 3000,
  currencyDisplay: 'INR_IN',
  theme: 'light',
};

function makeGoal(overrides: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id: 'goal-1',
    name: 'Headphones Fund',
    targetAmount: 2500,
    allocatedAmount: 500,
    createdAt: shiftLocalDate(TODAY, -4), // 4 elapsed days => ₹125/day baseline
    targetDate: shiftLocalDate(TODAY, 25),
    ...overrides,
  };
}

// ============================================================================
// FEATURE 1: WHAT-IF SAVINGS SIMULATOR TESTS (1 - 9)
// ============================================================================

test('S1. Weekly extra savings ₹0 shows zero extra monthly savings and zero days saved', () => {
  const goal = makeGoal();
  const sim = computeWhatIfSimulation(goal, 0, TODAY);

  assert.equal(sim.status, 'ready');
  assert.equal(sim.weeklyExtraSavings, 0);
  assert.equal(sim.extraMonthlySavings, 0);
  assert.equal(sim.extraDailySavings, 0);
  assert.equal(sim.remainingAmount, 2000);
  assert.equal(sim.baselineDailyPace, 125);
  assert.equal(sim.projectedDailyPace, 125);
  assert.equal(sim.currentEstimatedDays, 16);
  assert.equal(sim.newEstimatedDays, 16);
  assert.equal(sim.currentEstimatedCompletionDate, shiftLocalDate(TODAY, 16));
  assert.equal(sim.newEstimatedCompletionDate, shiftLocalDate(TODAY, 16));
  assert.equal(sim.daysSaved, 0);
});

test('S2 & S3 & S8. Weekly extra savings ₹100 and ₹500 compute exact extra monthly savings, local completion dates, and days saved', () => {
  const goal = makeGoal(); // remaining 2000, baseline 500/4 = 125/day => 16 days

  const sim100 = computeWhatIfSimulation(goal, 100, TODAY);
  assert.equal(sim100.status, 'ready');
  assert.equal(sim100.extraMonthlySavings, 400);
  assert.equal(sim100.extraDailySavings, 14.29);
  assert.equal(sim100.currentEstimatedCompletionDate, '2026-07-01'); // 2026-06-15 + 16 days
  // 2000 / (125 + 100/7) = 2000 / 139.2857 = 14.3589 -> ceil = 15 days => 2026-06-30
  assert.equal(sim100.newEstimatedDays, 15);
  assert.equal(sim100.newEstimatedCompletionDate, '2026-06-30');
  assert.equal(sim100.daysSaved, 1);
  assert.equal(sim100.message, 'You could reach your goal 1 day earlier!');

  const sim500 = computeWhatIfSimulation(goal, 500, TODAY);
  assert.equal(sim500.status, 'ready');
  assert.equal(sim500.extraMonthlySavings, 2000);
  assert.equal(sim500.extraDailySavings, 71.43);
  // 2000 / (125 + 500/7) = 2000 / 196.4285 = 10.1818 -> ceil = 11 days => 2026-06-26
  assert.equal(sim500.newEstimatedDays, 11);
  assert.equal(sim500.newEstimatedCompletionDate, '2026-06-26');
  assert.equal(sim500.daysSaved, 5);
  assert.equal(sim500.message, 'You could reach your goal 5 days earlier!');
});

test('S4. No active goal returns no_active_goal prompt safely', () => {
  const sim = computeWhatIfSimulation(null, 100, TODAY);
  assert.equal(sim.status, 'no_active_goal');
  assert.equal(sim.message, 'Create a savings goal to use this simulator.');
  assert.equal(sim.currentEstimatedCompletionDate, null);
  assert.equal(sim.newEstimatedCompletionDate, null);
  assert.equal(sim.daysSaved, 0);
});

test('S5. Completed goal returns congratulations state and never calculates extra completion days', () => {
  const completedGoal = makeGoal({ allocatedAmount: 2500 });
  const sim = computeWhatIfSimulation(completedGoal, 300, TODAY);
  assert.equal(sim.status, 'completed');
  assert.equal(sim.remainingAmount, 0);
  assert.equal(sim.daysSaved, 0);
  assert.equal(sim.currentEstimatedCompletionDate, null);
  assert.equal(sim.newEstimatedCompletionDate, null);
  assert.equal(sim.message, 'Congratulations! This goal is already completed.');
});

test('S6. Invalid or past target date never produces misleading future completion estimates', () => {
  const invalidTargetGoal = makeGoal({ targetDate: '2026-02-30' });
  const simInvalid = computeWhatIfSimulation(invalidTargetGoal, 100, TODAY);
  assert.equal(simInvalid.status, 'invalid_target_date');
  assert.equal(simInvalid.currentEstimatedCompletionDate, null);
  assert.equal(simInvalid.newEstimatedCompletionDate, null);
  assert.equal(simInvalid.extraMonthlySavings, 400);

  const pastTargetGoal = makeGoal({ targetDate: shiftLocalDate(TODAY, -2) });
  const simPast = computeWhatIfSimulation(pastTargetGoal, 200, TODAY);
  assert.equal(simPast.status, 'past_target_date');
  assert.equal(simPast.currentEstimatedCompletionDate, null);
  assert.equal(simPast.newEstimatedCompletionDate, null);
  assert.equal(simPast.extraMonthlySavings, 800);
});

test('S7. Missing baseline savings pace shows extra contribution without inventing a completion date', () => {
  const zeroAllocGoal = makeGoal({ allocatedAmount: 0 });
  const simZeroAlloc = computeWhatIfSimulation(zeroAllocGoal, 100, TODAY);
  assert.equal(simZeroAlloc.status, 'missing_baseline_pace');
  assert.equal(simZeroAlloc.baselineDailyPace, null);
  assert.equal(simZeroAlloc.currentEstimatedCompletionDate, null);
  assert.equal(simZeroAlloc.newEstimatedCompletionDate, null);
  assert.equal(simZeroAlloc.extraMonthlySavings, 400);
  assert.equal(simZeroAlloc.remainingAmount, 2500);
  assert.ok(simZeroAlloc.message.toLowerCase().includes('baseline savings pace is unavailable'));

  const dayZeroGoal = makeGoal({ createdAt: TODAY, allocatedAmount: 500 });
  const simDayZero = computeWhatIfSimulation(dayZeroGoal, 100, TODAY);
  assert.equal(simDayZero.status, 'missing_baseline_pace');
  assert.equal(simDayZero.currentEstimatedCompletionDate, null);
  assert.equal(simDayZero.extraMonthlySavings, 400);
});

test('S9. Running simulator across multiple slider values never modifies goals, transactions, totals, or localStorage', () => {
  const goals = [makeGoal()];
  const transactions: Transaction[] = [
    {
      id: 'tx-1',
      date: shiftLocalDate(TODAY, -4),
      type: 'income',
      category: 'Pocket Money',
      amount: 2000,
      note: 'Allowance',
      createdAt: CREATED_AT,
    },
  ];
  const goalSnapshotBefore = JSON.stringify(goals);
  const txSnapshotBefore = JSON.stringify(transactions);
  const totalsBefore = computeFinancialTotals(transactions, goals);

  computeWhatIfSimulation(goals[0], 0, TODAY);
  computeWhatIfSimulation(goals[0], 100, TODAY);
  computeWhatIfSimulation(goals[0], 500, TODAY);

  assert.equal(JSON.stringify(goals), goalSnapshotBefore);
  assert.equal(JSON.stringify(transactions), txSnapshotBefore);
  assert.deepEqual(computeFinancialTotals(transactions, goals), totalsBefore);
});

// ============================================================================
// FEATURE 2: DYNAMIC SAVINGS MILESTONES & ACHIEVEMENT BADGES TESTS (1 - 10)
// ============================================================================

test('M1 & M2. First Step starts locked when empty and unlocks on Money In OR positive goal allocation', () => {
  const emptyBadges = computeSavingsMilestones([], [], TODAY);
  assert.equal(emptyBadges.every((b) => !b.unlocked), true);

  // Only expense does NOT unlock First Step
  const expenseOnly: Transaction[] = [
    {
      id: 'e1',
      date: TODAY,
      type: 'expense',
      category: 'Food',
      amount: 100,
      note: 'Snack',
      createdAt: CREATED_AT,
    },
  ];
  const afterExpense = computeSavingsMilestones(expenseOnly, [], TODAY);
  assert.equal(afterExpense.find((b) => b.id === 'first_step')!.unlocked, false);

  // Money In unlocks First Step
  const withIncome: Transaction[] = [
    {
      id: 'i1',
      date: TODAY,
      type: 'income',
      category: 'Pocket Money',
      amount: 500,
      note: 'Pocket money',
      createdAt: CREATED_AT,
    },
  ];
  const afterIncome = computeSavingsMilestones(withIncome, [], TODAY);
  assert.equal(afterIncome.find((b) => b.id === 'first_step')!.unlocked, true);

  // Positive goal allocation alone also unlocks First Step
  const withAlloc = computeSavingsMilestones([], [makeGoal({ allocatedAmount: 100 })], TODAY);
  assert.equal(withAlloc.find((b) => b.id === 'first_step')!.unlocked, true);
});

test('M3 & M4. Halfway Hero locks below 50% and unlocks at exact 50% using canonical financeEngine progress', () => {
  const belowHalf = makeGoal({ targetAmount: 1000, allocatedAmount: 494 }); // rounds to 49%
  const badgesBelow = computeSavingsMilestones([], [belowHalf], TODAY);
  assert.equal(badgesBelow.find((b) => b.id === 'halfway_hero')!.unlocked, false);

  const exactHalf = makeGoal({ targetAmount: 1000, allocatedAmount: 500 }); // 50%
  const badgesHalf = computeSavingsMilestones([], [exactHalf], TODAY);
  assert.equal(badgesHalf.find((b) => b.id === 'halfway_hero')!.unlocked, true);
  assert.equal(badgesHalf.find((b) => b.id === 'goal_crusher')!.unlocked, false);
});

test('M5, M6 & M7. 3-Day No-Spend Pro unlocks on 3 consecutive no-spend days, breaks on spending, and ignores Money In', () => {
  // Empty DB or future-only transaction stays locked
  assert.equal(
    computeSavingsMilestones([], [], TODAY).find((b) => b.id === 'no_spend_pro')!.unlocked,
    false
  );
  assert.equal(
    computeSavingsMilestones(
      [
        {
          id: 'fut',
          date: shiftLocalDate(TODAY, 2),
          type: 'income',
          category: 'Pocket Money',
          amount: 500,
          note: 'Future',
          createdAt: CREATED_AT,
        },
      ],
      [],
      TODAY
    ).find((b) => b.id === 'no_spend_pro')!.unlocked,
    false
  );

  // 3 consecutive qualifying days: d-2 (income), d-1 (no spend), today (income)
  const threeDaysWithIncome: Transaction[] = [
    {
      id: 't1',
      date: shiftLocalDate(TODAY, -2),
      type: 'income',
      category: 'Pocket Money',
      amount: 1000,
      note: 'Allowance',
      createdAt: CREATED_AT,
    },
    {
      id: 't2',
      date: TODAY,
      type: 'income',
      category: 'Gift',
      amount: 200,
      note: 'Money In does not break streak',
      createdAt: CREATED_AT,
    },
  ];
  assert.equal(
    computeSavingsMilestones(threeDaysWithIncome, [], TODAY).find((b) => b.id === 'no_spend_pro')!
      .unlocked,
    true
  );

  // Spending on middle day (d-1) breaks the consecutive 3-day streak
  const brokenBySpend: Transaction[] = [
    ...threeDaysWithIncome,
    {
      id: 'exp-mid',
      date: shiftLocalDate(TODAY, -1),
      type: 'expense',
      category: 'Food',
      amount: 50,
      note: 'Snacks',
      createdAt: CREATED_AT,
    },
  ];
  assert.equal(
    computeSavingsMilestones(brokenBySpend, [], TODAY).find((b) => b.id === 'no_spend_pro')!
      .unlocked,
    false
  );
});

test('M8, M9 & M10. Goal Crusher unlocks at 100%, completed historical goals count, and badges update reactively with UI render', () => {
  const historicalCompletedGoal: SavingsGoal = makeGoal({
    id: 'g-hist',
    name: 'Old Book Goal',
    targetAmount: 1000,
    allocatedAmount: 1000,
    createdAt: shiftLocalDate(TODAY, -40),
    targetDate: shiftLocalDate(TODAY, -10),
  });
  const activeLowGoal: SavingsGoal = makeGoal({
    id: 'g-active',
    name: 'Cycle',
    targetAmount: 5000,
    allocatedAmount: 200,
  });

  // 1. Before funding -> Goal Crusher locked, First Step unlocked via allocation
  const initialBadges = computeSavingsMilestones([], [activeLowGoal], TODAY);
  assert.equal(initialBadges.find((b) => b.id === 'first_step')!.unlocked, true);
  assert.equal(initialBadges.find((b) => b.id === 'goal_crusher')!.unlocked, false);

  // 2. With historical completed goal in saved records -> Goal Crusher unlocks
  const updatedBadges = computeSavingsMilestones(
    [],
    [activeLowGoal, historicalCompletedGoal],
    TODAY
  );
  assert.equal(updatedBadges.find((b) => b.id === 'goal_crusher')!.unlocked, true);
  assert.equal(updatedBadges.find((b) => b.id === 'halfway_hero')!.unlocked, true);

  // 3. Render GoalsView & DashboardView via FinanceProvider to confirm zero errors / NaN / Infinity
  const storage = createMemoryStorage({
    [STORAGE_KEYS.INITIALIZED]: '1',
    [STORAGE_KEYS.TRANSACTIONS]: JSON.stringify([
      {
        id: 'ui-inc',
        date: shiftLocalDate(TODAY, -3),
        type: 'income',
        category: 'Pocket Money',
        amount: 3000,
        note: 'Allowance',
        createdAt: CREATED_AT,
      },
    ]),
    [STORAGE_KEYS.GOALS]: JSON.stringify([activeLowGoal, historicalCompletedGoal]),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify(DEFAULT_SETTINGS),
  });

  const cleanup = installTestBrowserEnv(storage);
  try {
    const goalsHtml = renderToStaticMarkup(
      React.createElement(FinanceProvider, {
        children: React.createElement(GoalsView),
      })
    );
    assert.ok(goalsHtml.includes('What-If Savings Simulator'));
    assert.ok(goalsHtml.includes('Weekly Extra Savings by cutting snacks/entertainment.'));
    assert.equal(goalsHtml.includes('NaN'), false);
    assert.equal(goalsHtml.includes('Infinity'), false);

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
    assert.ok(dashboardHtml.includes('Savings Milestones &amp; Badges'));
    assert.ok(dashboardHtml.includes('First Step'));
    assert.ok(dashboardHtml.includes('Halfway Hero'));
    assert.ok(dashboardHtml.includes('3-Day No-Spend Pro'));
    assert.ok(dashboardHtml.includes('Goal Crusher'));
    assert.equal(dashboardHtml.includes('NaN'), false);
    assert.equal(dashboardHtml.includes('Infinity'), false);
  } finally {
    cleanup();
  }
});
