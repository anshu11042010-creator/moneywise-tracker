import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DashboardView } from '../components/DashboardView';
import { GoalsView } from '../components/GoalsView';
import { SettingsView } from '../components/SettingsView';
import { TransactionsView } from '../components/TransactionsView';
import { FinanceProvider } from '../context/FinanceContext';
import type { AppSettings, SavingsGoal, Transaction } from '../types/finance';
import { shiftLocalDate } from './date';
import {
  applyAddGoal,
  applyAddTransaction,
  applyAllocateToGoal,
  applyDeleteGoal,
  applyDeleteTransaction,
  applyUpdateGoal,
  applyUpdateTransaction,
} from './financeActions';
import { roundCurrency } from './financeEngine';
import {
  loadPersistedFinanceState,
  safeWriteStorageKey,
  sanitizeGoals,
  sanitizeSettings,
  sanitizeTransactions,
  STORAGE_KEYS,
  type StorageLike,
} from './persistence';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  dump(): Record<string, string>;
  writeCounts: Record<string, number>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  const writeCounts: Record<string, number> = {};
  return {
    writeCounts,
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
      writeCounts[key] = (writeCounts[key] ?? 0) + 1;
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

function installGlobalStorage(storage: StorageLike): () => void {
  const keys = () => {
    const known = [
      STORAGE_KEYS.INITIALIZED,
      STORAGE_KEYS.TRANSACTIONS,
      STORAGE_KEYS.GOALS,
      STORAGE_KEYS.SETTINGS,
    ];
    return known.filter((k) => storage.getItem(k) !== null);
  };
  const prev = (globalThis as { localStorage?: Storage }).localStorage;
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
  return () => {
    if (prev === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = prev;
    }
  };
}

const TODAY = '2026-06-15';

test('P1. Genuine first-time initialization seeds demo data once and survives refresh', () => {
  const storage = createMemoryStorage();
  const firstLoad = loadPersistedFinanceState(storage, TODAY);

  assert.equal(firstLoad.warning, null);
  assert.ok(firstLoad.transactions.length > 0);
  assert.ok(firstLoad.goals.length > 0);
  assert.equal(storage.getItem(STORAGE_KEYS.INITIALIZED), 'true');

  // Simulate user clearing demo data and refreshing browser
  safeWriteStorageKey(STORAGE_KEYS.TRANSACTIONS, [], storage);
  safeWriteStorageKey(STORAGE_KEYS.GOALS, [], storage);

  const afterRefresh = loadPersistedFinanceState(storage, TODAY);
  assert.equal(afterRefresh.transactions.length, 0);
  assert.equal(afterRefresh.goals.length, 0);
});

test('P2. Existing user data is NEVER overwritten with demo data even if initialized flag is missing', () => {
  const userTx: Transaction = {
    id: 'user-tx-1',
    date: TODAY,
    type: 'income',
    category: 'Salary',
    amount: 4500,
    note: 'Freelance payout',
    isDemo: false,
    createdAt: `${TODAY}T10:00:00`,
  };
  const userGoal: SavingsGoal = {
    id: 'user-goal-1',
    name: 'Emergency Fund',
    targetAmount: 10000,
    allocatedAmount: 2500,
    targetDate: shiftLocalDate(TODAY, 60),
    createdAt: TODAY,
    isDemo: false,
  };
  const userSettings: AppSettings = {
    monthlyBudget: 6500,
    currencyDisplay: 'INR_CODE',
    theme: 'light',
  };

  // Note: INITIALIZED key intentionally omitted!
  const storage = createMemoryStorage({
    [STORAGE_KEYS.TRANSACTIONS]: JSON.stringify([userTx]),
    [STORAGE_KEYS.GOALS]: JSON.stringify([userGoal]),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify(userSettings),
  });

  const loaded = loadPersistedFinanceState(storage, TODAY);
  assert.equal(loaded.warning, null);
  assert.equal(loaded.transactions.length, 1);
  assert.equal(loaded.transactions[0].id, 'user-tx-1');
  assert.equal(loaded.transactions[0].amount, 4500);
  assert.equal(loaded.goals.length, 1);
  assert.equal(loaded.goals[0].id, 'user-goal-1');
  assert.equal(loaded.goals[0].allocatedAmount, 2500);
  assert.deepEqual(loaded.settings, userSettings);
  assert.equal(storage.getItem(STORAGE_KEYS.INITIALIZED), 'true');
});

test('P3. Income & Expense transactions persist across create, edit, delete, refresh, and tab reopen', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEYS.INITIALIZED]: 'true',
    [STORAGE_KEYS.TRANSACTIONS]: JSON.stringify([]),
    [STORAGE_KEYS.GOALS]: JSON.stringify([]),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify({
      monthlyBudget: 3000,
      currencyDisplay: 'INR_IN',
      theme: 'dark',
    }),
  });

  // Session 1: create income + expense
  let state = loadPersistedFinanceState(storage, TODAY);
  const addIncome = applyAddTransaction(state.transactions, {
    date: TODAY,
    type: 'income',
    category: 'Pocket Money',
    amount: 2500.5,
    note: 'Monthly stipend',
  });
  assert.equal(addIncome.ok, true);
  safeWriteStorageKey(STORAGE_KEYS.TRANSACTIONS, addIncome.transactions!, storage);

  const addExpense = applyAddTransaction(addIncome.transactions!, {
    date: TODAY,
    type: 'expense',
    category: 'Food',
    amount: 350.25,
    note: 'Dinner',
  });
  assert.equal(addExpense.ok, true);
  assert.notEqual(addExpense.transactions![0].id, addExpense.transactions![1].id);
  safeWriteStorageKey(STORAGE_KEYS.TRANSACTIONS, addExpense.transactions!, storage);

  // Refresh #1: verify both transactions restored with exact fields
  state = loadPersistedFinanceState(storage, TODAY);
  assert.equal(state.transactions.length, 2);
  const incomeTx = state.transactions.find((t) => t.type === 'income')!;
  const expenseTx = state.transactions.find((t) => t.type === 'expense')!;
  assert.equal(incomeTx.amount, 2500.5);
  assert.equal(expenseTx.amount, 350.25);

  // Edit expense transaction -> stable ID preserved, untouched income preserved
  const edited = applyUpdateTransaction(state.transactions, expenseTx.id, {
    date: TODAY,
    type: 'expense',
    category: 'Travel',
    amount: 420.75,
    note: 'Train pass',
  });
  assert.equal(edited.ok, true);
  safeWriteStorageKey(STORAGE_KEYS.TRANSACTIONS, edited.transactions!, storage);

  // Close & reopen tab -> verify edit persisted
  state = loadPersistedFinanceState(storage, TODAY);
  const updatedExpense = state.transactions.find((t) => t.id === expenseTx.id)!;
  assert.equal(updatedExpense.category, 'Travel');
  assert.equal(updatedExpense.amount, 420.75);
  assert.equal(updatedExpense.note, 'Train pass');
  assert.equal(updatedExpense.createdAt, expenseTx.createdAt);
  assert.equal(state.transactions.find((t) => t.id === incomeTx.id)!.amount, 2500.5);

  // Delete expense only -> verify income, goals, and settings remain intact
  const afterDelete = applyDeleteTransaction(state.transactions, expenseTx.id);
  safeWriteStorageKey(STORAGE_KEYS.TRANSACTIONS, afterDelete, storage);

  state = loadPersistedFinanceState(storage, TODAY);
  assert.equal(state.transactions.length, 1);
  assert.equal(state.transactions[0].id, incomeTx.id);
  assert.equal(state.settings.monthlyBudget, 3000);
});

test('P4. Savings goals, allocations, edits, and deletions persist independently without touching transactions or settings', () => {
  const initialTx: Transaction = {
    id: 'tx-persist-1',
    date: TODAY,
    type: 'income',
    category: 'Salary',
    amount: 5000,
    note: 'Paycheck',
    createdAt: `${TODAY}T09:00:00`,
  };
  const storage = createMemoryStorage({
    [STORAGE_KEYS.INITIALIZED]: 'true',
    [STORAGE_KEYS.TRANSACTIONS]: JSON.stringify([initialTx]),
    [STORAGE_KEYS.GOALS]: JSON.stringify([]),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify({
      monthlyBudget: 4000,
      currencyDisplay: 'INR_IN',
      theme: 'dark',
    }),
  });

  let state = loadPersistedFinanceState(storage, TODAY);
  const g1Res = applyAddGoal(
    state.goals,
    { name: 'Laptop', targetAmount: 4000, targetDate: shiftLocalDate(TODAY, 30) },
    TODAY
  );
  assert.equal(g1Res.ok, true);
  const g2Res = applyAddGoal(
    g1Res.goals!,
    { name: 'Trip', targetAmount: 2000, targetDate: shiftLocalDate(TODAY, 20) },
    TODAY
  );
  assert.equal(g2Res.ok, true);
  assert.notEqual(g2Res.goals![0].id, g2Res.goals![1].id);

  const laptopId = g2Res.goals!.find((g) => g.name === 'Laptop')!.id;
  const tripId = g2Res.goals!.find((g) => g.name === 'Trip')!.id;

  const allocRes = applyAllocateToGoal(state.transactions, g2Res.goals!, laptopId, 1500);
  assert.equal(allocRes.ok, true);
  safeWriteStorageKey(STORAGE_KEYS.GOALS, allocRes.goals!, storage);

  // Verify transaction & settings keys were NOT rewritten when updating goals
  assert.equal(storage.writeCounts[STORAGE_KEYS.TRANSACTIONS] ?? 0, 0);
  assert.equal(storage.writeCounts[STORAGE_KEYS.SETTINGS] ?? 0, 0);

  // Refresh -> verify goals & allocations restored
  state = loadPersistedFinanceState(storage, TODAY);
  assert.equal(state.goals.length, 2);
  assert.equal(state.goals.find((g) => g.id === laptopId)!.allocatedAmount, 1500);

  // Edit Laptop goal name, target, and date -> allocatedAmount and Trip goal untouched
  const newTargetDate = shiftLocalDate(TODAY, 45);
  const editedGoal = applyUpdateGoal(state.goals, laptopId, {
    name: 'Workstation Laptop',
    targetAmount: 4500,
    targetDate: newTargetDate,
  });
  assert.equal(editedGoal.ok, true);
  safeWriteStorageKey(STORAGE_KEYS.GOALS, editedGoal.goals!, storage);

  // Delete Trip goal -> Laptop goal, transactions, and settings untouched across reopen
  const afterDeleteGoal = applyDeleteGoal(editedGoal.goals!, tripId);
  safeWriteStorageKey(STORAGE_KEYS.GOALS, afterDeleteGoal, storage);

  state = loadPersistedFinanceState(storage, TODAY);
  assert.equal(state.goals.length, 1);
  assert.equal(state.goals[0].id, laptopId);
  assert.equal(state.goals[0].name, 'Workstation Laptop');
  assert.equal(state.goals[0].targetAmount, 4500);
  assert.equal(state.goals[0].targetDate, newTargetDate);
  assert.equal(state.goals[0].allocatedAmount, 1500);
  assert.equal(state.transactions.length, 1);
  assert.equal(state.transactions[0].id, 'tx-persist-1');
  assert.equal(state.settings.monthlyBudget, 4000);
});

test('P5. Budget limits, currency display, and theme selection persist across refresh without affecting data', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEYS.INITIALIZED]: 'true',
    [STORAGE_KEYS.TRANSACTIONS]: JSON.stringify([]),
    [STORAGE_KEYS.GOALS]: JSON.stringify([]),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify({
      monthlyBudget: 3000,
      currencyDisplay: 'INR_IN',
      theme: 'dark',
    }),
  });

  const nextSettings: AppSettings = {
    monthlyBudget: roundCurrency(4250.75),
    currencyDisplay: 'INR_INTL',
    theme: 'light',
  };
  safeWriteStorageKey(STORAGE_KEYS.SETTINGS, nextSettings, storage);

  let reloaded = loadPersistedFinanceState(storage, TODAY);
  assert.equal(reloaded.settings.monthlyBudget, 4250.75);
  assert.equal(reloaded.settings.currencyDisplay, 'INR_INTL');
  assert.equal(reloaded.settings.theme, 'light');

  // Explicitly setting budget to 0 must stay 0 across refresh (not revert to default 3000)
  safeWriteStorageKey(
    STORAGE_KEYS.SETTINGS,
    { ...reloaded.settings, monthlyBudget: 0, currencyDisplay: 'INR_CODE' },
    storage
  );
  reloaded = loadPersistedFinanceState(storage, TODAY);
  assert.equal(reloaded.settings.monthlyBudget, 0);
  assert.equal(reloaded.settings.currencyDisplay, 'INR_CODE');
  assert.equal(reloaded.settings.theme, 'light');
});

test('P6. Corrupted JSON in one section does not destroy valid sections or clobber raw data on startup', () => {
  const validGoal: SavingsGoal = {
    id: 'g-safe',
    name: 'College Books',
    targetAmount: 1200,
    allocatedAmount: 300,
    targetDate: shiftLocalDate(TODAY, 15),
    createdAt: TODAY,
  };
  const validSettings: AppSettings = {
    monthlyBudget: 5000,
    currencyDisplay: 'INR_IN',
    theme: 'light',
  };

  const storage = createMemoryStorage({
    [STORAGE_KEYS.INITIALIZED]: 'true',
    [STORAGE_KEYS.TRANSACTIONS]: '{corrupted json!!!',
    [STORAGE_KEYS.GOALS]: JSON.stringify([validGoal]),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify(validSettings),
  });

  // Loading on startup must preserve Goals & Settings and NOT overwrite the corrupted key
  const loaded = loadPersistedFinanceState(storage, TODAY);
  assert.ok(loaded.warning);
  assert.deepEqual(loaded.transactions, []);
  assert.equal(loaded.goals.length, 1);
  assert.equal(loaded.goals[0].id, 'g-safe');
  assert.deepEqual(loaded.settings, validSettings);
  assert.equal(storage.getItem(STORAGE_KEYS.TRANSACTIONS), '{corrupted json!!!');

  // When a new valid write occurs later, raw corrupt payload is backed up before replacement
  safeWriteStorageKey(STORAGE_KEYS.TRANSACTIONS, [], storage);
  assert.equal(
    storage.getItem(`${STORAGE_KEYS.TRANSACTIONS}_corrupt_backup`),
    '{corrupted json!!!'
  );
});

test('P7. Partial array corruption and missing optional fields sanitize safely without wiping valid items', () => {
  const rawTxArray = [
    {
      id: 'valid-1',
      date: TODAY,
      type: 'income',
      category: 'Pocket Money',
      amount: 1000,
      note: 'Allowance',
      createdAt: `${TODAY}T08:00:00`,
    },
    { id: 'bad-negative', date: TODAY, type: 'expense', amount: -50 },
    null,
    {
      id: 'legacy-no-note',
      date: TODAY,
      type: 'expense',
      category: 'UnknownLegacyCat',
      amount: 120,
    },
  ];
  const rawGoalArray = [
    {
      id: 'g-valid',
      name: 'Bike',
      targetAmount: 3000,
      allocatedAmount: 500,
      targetDate: shiftLocalDate(TODAY, 10),
    },
    { id: 'g-broken', name: '', targetAmount: -10, allocatedAmount: 0 },
  ];

  const txs = sanitizeTransactions(rawTxArray);
  assert.equal(txs.length, 2);
  assert.equal(txs[1].id, 'legacy-no-note');
  assert.equal(txs[1].note, '');
  assert.equal(txs[1].category, 'Other Expense');
  assert.equal(txs[1].createdAt, `${TODAY}T00:00:00`);

  const goals = sanitizeGoals(rawGoalArray, TODAY);
  assert.equal(goals.length, 1);
  assert.equal(goals[0].id, 'g-valid');
  assert.equal(goals[0].createdAt, TODAY);

  const settings = sanitizeSettings({ monthlyBudget: -5, currencyDisplay: 'USD', theme: 'sepia' });
  assert.equal(settings.monthlyBudget, 3000);
  assert.equal(settings.currencyDisplay, 'INR_IN');
  assert.equal(settings.theme, 'dark');
});

test('P8. Full FinanceProvider mount/remount persistence check across Dashboard, Transactions, Goals, and Settings views', () => {
  const storage = createMemoryStorage();
  const restore = installGlobalStorage(storage);

  try {
    // 1. Initial mount seeds demo data into localStorage
    const firstHtml = renderToStaticMarkup(
      React.createElement(FinanceProvider, null, React.createElement(DashboardView, {
        onNavigate: () => {},
        onAddTransaction: () => {},
        onEditTransaction: () => {},
        onRequestClearDemo: () => {},
      }))
    );
    assert.match(firstHtml, /Dashboard/);
    assert.equal(storage.getItem(STORAGE_KEYS.INITIALIZED), 'true');

    // 2. Simulate user adding real transaction, goal, and updating budget/theme
    const state = loadPersistedFinanceState(storage, TODAY);
    const txOut = applyAddTransaction(state.transactions, {
      date: TODAY,
      type: 'income',
      category: 'Business',
      amount: 9876,
      note: 'Client milestone',
    });
    safeWriteStorageKey(STORAGE_KEYS.TRANSACTIONS, txOut.transactions!, storage);

    const goalOut = applyAddGoal(
      state.goals,
      { name: 'MacBook Pro', targetAmount: 80000, targetDate: shiftLocalDate(TODAY, 90) },
      TODAY
    );
    safeWriteStorageKey(STORAGE_KEYS.GOALS, goalOut.goals!, storage);
    safeWriteStorageKey(
      STORAGE_KEYS.SETTINGS,
      { monthlyBudget: 7500, currencyDisplay: 'INR_IN', theme: 'light' },
      storage
    );

    // 3. Simulate browser refresh / tab reopen by mounting fresh FinanceProvider instances across views
    const txHtml = renderToStaticMarkup(
      React.createElement(
        FinanceProvider,
        null,
        React.createElement(TransactionsView, {
          onAddTransaction: () => {},
          onEditTransaction: () => {},
        })
      )
    );
    assert.match(txHtml, /Client milestone/);
    assert.match(txHtml, /9,876/);

    const goalsHtml = renderToStaticMarkup(
      React.createElement(FinanceProvider, null, React.createElement(GoalsView))
    );
    assert.match(goalsHtml, /MacBook Pro/);

    const settingsHtml = renderToStaticMarkup(
      React.createElement(FinanceProvider, null, React.createElement(SettingsView))
    );
    assert.match(settingsHtml, /7500/);
  } finally {
    restore();
  }
});
