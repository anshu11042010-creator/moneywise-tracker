import type {
  CurrencyDisplay,
  SavingsGoal,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/finance';
import { formatCurrency } from './currency';
import { getTodayLocalDate, isValidLocalDate } from './date';
import { computeFinancialTotals, roundCurrency } from './financeEngine';

export interface TransactionInput {
  date: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  note: string;
}

export interface GoalInput {
  name: string;
  targetAmount: number;
  targetDate: string;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface TransactionActionOutcome extends ActionResult {
  transactions?: Transaction[];
}

export interface GoalActionOutcome extends ActionResult {
  goals?: SavingsGoal[];
}

function createStableId(prefix: 'tx' | 'goal'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function applyAddTransaction(
  transactions: Transaction[],
  input: TransactionInput
): TransactionActionOutcome {
  const cleanAmount = roundCurrency(input.amount);
  if (!Number.isFinite(input.amount) || cleanAmount <= 0) {
    return { ok: false, error: 'Amount must be a number greater than zero.' };
  }
  if (!input.date || !isValidLocalDate(input.date)) {
    return { ok: false, error: 'Valid date is required.' };
  }
  if (!input.category) {
    return { ok: false, error: 'Category is required.' };
  }

  const newTx: Transaction = {
    id: createStableId('tx'),
    date: input.date,
    type: input.type,
    category: input.category,
    amount: cleanAmount,
    note: input.note.trim(),
    isDemo: false,
    createdAt: new Date().toISOString(),
  };

  return { ok: true, transactions: [newTx, ...transactions] };
}

export function applyUpdateTransaction(
  transactions: Transaction[],
  id: string,
  input: TransactionInput
): TransactionActionOutcome {
  const cleanAmount = roundCurrency(input.amount);
  if (!Number.isFinite(input.amount) || cleanAmount <= 0) {
    return { ok: false, error: 'Amount must be a number greater than zero.' };
  }
  if (!input.date || !isValidLocalDate(input.date)) {
    return { ok: false, error: 'Valid date is required.' };
  }
  if (!input.category) {
    return { ok: false, error: 'Category is required.' };
  }
  if (!transactions.some((tx) => tx.id === id)) {
    return { ok: false, error: 'Transaction not found.' };
  }

  return {
    ok: true,
    transactions: transactions.map((tx) =>
      tx.id === id
        ? {
            ...tx,
            date: input.date,
            type: input.type,
            category: input.category,
            amount: cleanAmount,
            note: input.note.trim(),
            isDemo: false,
          }
        : tx
    ),
  };
}

export function applyDeleteTransaction(transactions: Transaction[], id: string): Transaction[] {
  return transactions.filter((tx) => tx.id !== id);
}

export function applyAddGoal(
  goals: SavingsGoal[],
  input: GoalInput,
  todayStr: string = getTodayLocalDate()
): GoalActionOutcome {
  const cleanName = input.name.trim();
  const cleanTarget = roundCurrency(input.targetAmount);
  if (!cleanName) {
    return { ok: false, error: 'Goal name is required.' };
  }
  if (!Number.isFinite(input.targetAmount) || cleanTarget <= 0) {
    return { ok: false, error: 'Target amount must be greater than zero.' };
  }
  if (!input.targetDate || !isValidLocalDate(input.targetDate)) {
    return { ok: false, error: 'Valid target date is required.' };
  }

  const newGoal: SavingsGoal = {
    id: createStableId('goal'),
    name: cleanName,
    targetAmount: cleanTarget,
    allocatedAmount: 0,
    targetDate: input.targetDate,
    createdAt: todayStr,
    isDemo: false,
  };

  return { ok: true, goals: [newGoal, ...goals] };
}

export function applyUpdateGoal(
  goals: SavingsGoal[],
  id: string,
  input: GoalInput
): GoalActionOutcome {
  const cleanName = input.name.trim();
  const cleanTarget = roundCurrency(input.targetAmount);
  if (!cleanName) {
    return { ok: false, error: 'Goal name is required.' };
  }
  if (!Number.isFinite(input.targetAmount) || cleanTarget <= 0) {
    return { ok: false, error: 'Target amount must be greater than zero.' };
  }
  if (!input.targetDate || !isValidLocalDate(input.targetDate)) {
    return { ok: false, error: 'Valid target date is required.' };
  }
  if (!goals.some((g) => g.id === id)) {
    return { ok: false, error: 'Savings goal not found.' };
  }

  return {
    ok: true,
    goals: goals.map((g) =>
      g.id === id
        ? {
            ...g,
            name: cleanName,
            targetAmount: cleanTarget,
            targetDate: input.targetDate,
            isDemo: false,
          }
        : g
    ),
  };
}

export function applyDeleteGoal(goals: SavingsGoal[], id: string): SavingsGoal[] {
  return goals.filter((g) => g.id !== id);
}

export function applyAllocateToGoal(
  transactions: Transaction[],
  goals: SavingsGoal[],
  goalId: string,
  deltaAmount: number,
  currencyDisplay: CurrencyDisplay = 'INR_IN'
): GoalActionOutcome {
  const goal = goals.find((g) => g.id === goalId);
  if (!goal) {
    return { ok: false, error: 'Savings goal not found.' };
  }

  const roundedDelta = roundCurrency(deltaAmount);
  if (!Number.isFinite(deltaAmount) || roundedDelta === 0) {
    return { ok: false, error: 'Enter a valid non-zero amount (at least ₹0.01).' };
  }

  const totals = computeFinancialTotals(transactions, goals);
  const currentGoalAllocated = roundCurrency(Math.max(0, goal.allocatedAmount));

  if (deltaAmount > 0) {
    if (
      deltaAmount > totals.availableToAllocate + 1e-6 ||
      Math.round(roundedDelta * 100) > Math.round(totals.availableToAllocate * 100)
    ) {
      return {
        ok: false,
        error: `Only ${formatCurrency(
          totals.availableToAllocate,
          currencyDisplay
        )} is available to allocate without double-counting.`,
      };
    }
    const nextAllocated = roundCurrency(currentGoalAllocated + roundedDelta);
    return {
      ok: true,
      goals: goals.map((g) =>
        g.id === goalId ? { ...g, allocatedAmount: nextAllocated, isDemo: false } : g
      ),
    };
  }

  const rawWithdrawAmt = Math.abs(deltaAmount);
  const withdrawAmt = Math.abs(roundedDelta);
  if (
    rawWithdrawAmt > currentGoalAllocated + 1e-6 ||
    Math.round(withdrawAmt * 100) > Math.round(currentGoalAllocated * 100)
  ) {
    return {
      ok: false,
      error: `Cannot withdraw more than the ${formatCurrency(
        currentGoalAllocated,
        currencyDisplay
      )} allocated to this goal.`,
    };
  }
  const nextAllocated = Math.max(0, roundCurrency(currentGoalAllocated - withdrawAmt));
  return {
    ok: true,
    goals: goals.map((g) =>
      g.id === goalId ? { ...g, allocatedAmount: nextAllocated, isDemo: false } : g
    ),
  };
}
