import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  CoachRecommendation,
  CurrencyDisplay,
  SavingsGoal,
  SmartAlert,
  StreakSummary,
  ThemeMode,
  Transaction,
} from '../types/finance';
import { formatCurrency } from '../utils/currency';
import { getTodayLocalDate } from '../utils/date';
import {
  createDemoGoals,
  createDemoTransactions,
  DEFAULT_DEMO_SETTINGS,
} from '../utils/demoData';
import {
  applyAddGoal,
  applyAddTransaction,
  applyAllocateToGoal,
  applyDeleteGoal,
  applyDeleteTransaction,
  applyUpdateGoal,
  applyUpdateTransaction,
  type ActionResult,
  type GoalInput,
  type TransactionInput,
} from '../utils/financeActions';
import {
  computeAnalyticsDatasets,
  computeBudgetSummary,
  computeFinancialTotals,
  computeMoneyCoachTips,
  computeNoSpendStreak,
  computeSmartAlerts,
  roundCurrency,
  type AnalyticsDatasets,
  type BudgetSummary,
  type FinancialTotals,
} from '../utils/financeEngine';

import {
  loadPersistedFinanceState,
  safeWriteStorageKey,
  sanitizeGoals,
  sanitizeSettings,
  sanitizeTransactions,
  STORAGE_KEYS,
} from '../utils/persistence';

export type { GoalInput, TransactionInput };

interface FinanceContextValue {
  transactions: Transaction[];
  goals: SavingsGoal[];
  settings: AppSettings;
  storageWarning: string | null;
  hasDemoData: boolean;
  totals: FinancialTotals;
  budgetSummary: BudgetSummary;
  streak: StreakSummary;
  alerts: SmartAlert[];
  coachTips: CoachRecommendation[];
  analytics: AnalyticsDatasets;
  formatAmount: (value: number) => string;
  addTransaction: (input: TransactionInput) => ActionResult;
  updateTransaction: (id: string, input: TransactionInput) => ActionResult;
  deleteTransaction: (id: string) => void;
  clearAllTransactions: () => void;
  addGoal: (input: GoalInput) => ActionResult;
  updateGoal: (id: string, input: GoalInput) => ActionResult;
  deleteGoal: (id: string) => void;
  allocateToGoal: (goalId: string, deltaAmount: number) => ActionResult;
  updateMonthlyBudget: (amount: number) => ActionResult;
  updateCurrencyDisplay: (display: CurrencyDisplay) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  clearDemoData: () => void;
  resetAllData: () => void;
  restoreDemoData: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [initial] = useState(() => loadPersistedFinanceState());
  const [transactions, setTransactions] = useState<Transaction[]>(initial.transactions);
  const [goals, setGoals] = useState<SavingsGoal[]>(initial.goals);
  const [settings, setSettings] = useState<AppSettings>(initial.settings);
  const [storageWarning, setStorageWarning] = useState<string | null>(initial.warning);

  const transactionsRef = useRef<Transaction[]>(initial.transactions);
  const goalsRef = useRef<SavingsGoal[]>(initial.goals);
  const settingsRef = useRef<AppSettings>(initial.settings);

  const commitTransactions = (
    updater: Transaction[] | ((prev: Transaction[]) => Transaction[])
  ) => {
    const next =
      typeof updater === 'function' ? updater(transactionsRef.current) : updater;
    transactionsRef.current = next;
    const err = safeWriteStorageKey(STORAGE_KEYS.TRANSACTIONS, next);
    setStorageWarning(err);
    setTransactions(next);
  };

  const commitGoals = (
    updater: SavingsGoal[] | ((prev: SavingsGoal[]) => SavingsGoal[])
  ) => {
    const next = typeof updater === 'function' ? updater(goalsRef.current) : updater;
    goalsRef.current = next;
    const err = safeWriteStorageKey(STORAGE_KEYS.GOALS, next);
    setStorageWarning(err);
    setGoals(next);
  };

  const commitSettings = (
    updater: AppSettings | ((prev: AppSettings) => AppSettings)
  ) => {
    const next = typeof updater === 'function' ? updater(settingsRef.current) : updater;
    settingsRef.current = next;
    const err = safeWriteStorageKey(STORAGE_KEYS.SETTINGS, next);
    setStorageWarning(err);
    setSettings(next);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.newValue === null) return;
      try {
        const parsed = JSON.parse(event.newValue);
        if (event.key === STORAGE_KEYS.TRANSACTIONS) {
          const next = sanitizeTransactions(parsed);
          transactionsRef.current = next;
          setTransactions(next);
        } else if (event.key === STORAGE_KEYS.GOALS) {
          const next = sanitizeGoals(parsed);
          goalsRef.current = next;
          setGoals(next);
        } else if (event.key === STORAGE_KEYS.SETTINGS) {
          const next = sanitizeSettings(parsed);
          settingsRef.current = next;
          setSettings(next);
        }
      } catch {
        // Ignore malformed cross-tab payloads.
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const todayStr = getTodayLocalDate();

  const totals = useMemo(
    () => computeFinancialTotals(transactions, goals),
    [transactions, goals]
  );

  const budgetSummary = useMemo(
    () => computeBudgetSummary(transactions, settings.monthlyBudget, todayStr),
    [transactions, settings.monthlyBudget, todayStr]
  );

  const streak = useMemo(
    () => computeNoSpendStreak(transactions, todayStr),
    [transactions, todayStr]
  );

  const alerts = useMemo(
    () => computeSmartAlerts(transactions, goals, settings, todayStr),
    [transactions, goals, settings, todayStr]
  );

  const coachTips = useMemo(
    () => computeMoneyCoachTips(transactions, goals, settings, todayStr),
    [transactions, goals, settings, todayStr]
  );

  const analytics = useMemo(
    () => computeAnalyticsDatasets(transactions, goals, todayStr),
    [transactions, goals, todayStr]
  );

  const hasDemoData = useMemo(
    () => transactions.some((tx) => tx.isDemo) || goals.some((g) => g.isDemo),
    [transactions, goals]
  );

  const formatAmount = (value: number) => formatCurrency(value, settings.currencyDisplay);

  const addTransaction = (input: TransactionInput): ActionResult => {
    const res = applyAddTransaction(transactionsRef.current, input);
    if (!res.ok || !res.transactions) {
      return { ok: false, error: res.error };
    }
    commitTransactions(res.transactions);
    return { ok: true };
  };

  const updateTransaction = (id: string, input: TransactionInput): ActionResult => {
    const res = applyUpdateTransaction(transactionsRef.current, id, input);
    if (!res.ok || !res.transactions) {
      return { ok: false, error: res.error };
    }
    commitTransactions(res.transactions);
    return { ok: true };
  };

  const deleteTransaction = (id: string) => {
    commitTransactions(applyDeleteTransaction(transactionsRef.current, id));
  };

  const clearAllTransactions = () => {
    commitTransactions([]);
  };

  const addGoal = (input: GoalInput): ActionResult => {
    const res = applyAddGoal(goalsRef.current, input, todayStr);
    if (!res.ok || !res.goals) {
      return { ok: false, error: res.error };
    }
    commitGoals(res.goals);
    return { ok: true };
  };

  const updateGoal = (id: string, input: GoalInput): ActionResult => {
    const res = applyUpdateGoal(goalsRef.current, id, input);
    if (!res.ok || !res.goals) {
      return { ok: false, error: res.error };
    }
    commitGoals(res.goals);
    return { ok: true };
  };

  const deleteGoal = (id: string) => {
    commitGoals(applyDeleteGoal(goalsRef.current, id));
  };

  const allocateToGoal = (goalId: string, deltaAmount: number): ActionResult => {
    const res = applyAllocateToGoal(
      transactionsRef.current,
      goalsRef.current,
      goalId,
      deltaAmount,
      settingsRef.current.currencyDisplay
    );
    if (!res.ok || !res.goals) {
      return { ok: false, error: res.error };
    }
    commitGoals(res.goals);
    return { ok: true };
  };

  const updateMonthlyBudget = (amount: number): ActionResult => {
    if (!Number.isFinite(amount) || amount < 0) {
      return { ok: false, error: 'Monthly budget must be zero or a positive number.' };
    }
    commitSettings((prev) => ({
      ...prev,
      monthlyBudget: roundCurrency(amount),
    }));
    return { ok: true };
  };

  const updateCurrencyDisplay = (currencyDisplay: CurrencyDisplay) => {
    commitSettings((prev) => ({ ...prev, currencyDisplay }));
  };

  const setTheme = (theme: ThemeMode) => {
    commitSettings((prev) => ({ ...prev, theme }));
  };

  const toggleTheme = () => {
    commitSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const clearDemoData = () => {
    commitTransactions((prev) => prev.filter((tx) => !tx.isDemo));
    commitGoals((prev) => prev.filter((g) => !g.isDemo));
  };

  const resetAllData = () => {
    commitTransactions([]);
    commitGoals([]);
    commitSettings((prev) => ({
      ...prev,
      monthlyBudget: 0,
    }));
  };

  const restoreDemoData = () => {
    commitTransactions(createDemoTransactions());
    commitGoals(createDemoGoals());
    commitSettings((prev) => ({
      ...prev,
      monthlyBudget:
        prev.monthlyBudget > 0 ? prev.monthlyBudget : DEFAULT_DEMO_SETTINGS.monthlyBudget,
    }));
  };

  return (
    <FinanceContext.Provider
      value={{
        transactions,
        goals,
        settings,
        storageWarning,
        hasDemoData,
        totals,
        budgetSummary,
        streak,
        alerts,
        coachTips,
        analytics,
        formatAmount,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        clearAllTransactions,
        addGoal,
        updateGoal,
        deleteGoal,
        allocateToGoal,
        updateMonthlyBudget,
        updateCurrencyDisplay,
        setTheme,
        toggleTheme,
        clearDemoData,
        resetAllData,
        restoreDemoData,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider');
  }
  return ctx;
}
