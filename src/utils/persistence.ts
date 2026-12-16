import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type AppSettings,
  type SavingsGoal,
  type Transaction,
  type TransactionCategory,
} from '../types/finance';
import { getTodayLocalDate, isValidLocalDate } from './date';
import {
  createDemoGoals,
  createDemoTransactions,
  DEFAULT_DEMO_SETTINGS,
} from './demoData';
import { roundCurrency } from './financeEngine';

export const STORAGE_KEYS = {
  INITIALIZED: 'moneywise_initialized_v1',
  TRANSACTIONS: 'moneywise_transactions_v1',
  GOALS: 'moneywise_goals_v1',
  SETTINGS: 'moneywise_settings_v1',
} as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface PersistedFinanceState {
  transactions: Transaction[];
  goals: SavingsGoal[];
  settings: AppSettings;
  warning: string | null;
}

const INCOME_CATEGORY_SET = new Set<string>(INCOME_CATEGORIES);
const EXPENSE_CATEGORY_SET = new Set<string>(EXPENSE_CATEGORIES);

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

function safeCategory(type: 'income' | 'expense', rawCategory: unknown): TransactionCategory {
  if (typeof rawCategory === 'string') {
    if (type === 'income' && INCOME_CATEGORY_SET.has(rawCategory)) {
      return rawCategory as TransactionCategory;
    }
    if (type === 'expense' && EXPENSE_CATEGORY_SET.has(rawCategory)) {
      return rawCategory as TransactionCategory;
    }
  }
  return type === 'income' ? 'Other Income' : 'Other Expense';
}

export function sanitizeTransactions(rawValue: unknown): Transaction[] {
  if (!Array.isArray(rawValue)) return [];

  const result: Transaction[] = [];
  for (const item of rawValue) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Partial<Transaction>;

    if (typeof t.id !== 'string' || !t.id.trim()) continue;
    if (typeof t.date !== 'string' || !isValidLocalDate(t.date)) continue;
    if (t.type !== 'income' && t.type !== 'expense') continue;
    if (typeof t.amount !== 'number' || !Number.isFinite(t.amount)) continue;

    const cleanAmount = roundCurrency(t.amount);
    if (cleanAmount <= 0) continue;

    result.push({
      id: t.id,
      date: t.date,
      type: t.type,
      category: safeCategory(t.type, t.category),
      amount: cleanAmount,
      note: typeof t.note === 'string' ? t.note : '',
      isDemo: Boolean(t.isDemo),
      createdAt:
        typeof t.createdAt === 'string' && t.createdAt.trim()
          ? t.createdAt
          : `${t.date}T00:00:00`,
    });
  }
  return result;
}

export function sanitizeGoals(
  rawValue: unknown,
  todayStr: string = getTodayLocalDate()
): SavingsGoal[] {
  if (!Array.isArray(rawValue)) return [];

  const result: SavingsGoal[] = [];
  for (const item of rawValue) {
    if (!item || typeof item !== 'object') continue;
    const g = item as Partial<SavingsGoal>;

    if (typeof g.id !== 'string' || !g.id.trim()) continue;
    if (typeof g.name !== 'string' || !g.name.trim()) continue;
    if (typeof g.targetAmount !== 'number' || !Number.isFinite(g.targetAmount)) continue;
    if (typeof g.allocatedAmount !== 'number' || !Number.isFinite(g.allocatedAmount)) continue;

    const cleanTarget = roundCurrency(g.targetAmount);
    const cleanAllocated = roundCurrency(g.allocatedAmount);
    if (cleanTarget <= 0 || cleanAllocated < 0) continue;

    const targetDate =
      typeof g.targetDate === 'string' && isValidLocalDate(g.targetDate)
        ? g.targetDate
        : todayStr;
    const createdAt =
      typeof g.createdAt === 'string' && isValidLocalDate(g.createdAt)
        ? g.createdAt
        : todayStr;

    result.push({
      id: g.id,
      name: g.name.trim(),
      targetAmount: cleanTarget,
      allocatedAmount: cleanAllocated,
      targetDate,
      createdAt,
      isDemo: Boolean(g.isDemo),
    });
  }
  return result;
}

export function sanitizeSettings(rawValue: unknown): AppSettings {
  const s = (rawValue && typeof rawValue === 'object' ? rawValue : {}) as Partial<AppSettings>;
  const monthlyBudget =
    typeof s.monthlyBudget === 'number' &&
    Number.isFinite(s.monthlyBudget) &&
    s.monthlyBudget >= 0
      ? roundCurrency(s.monthlyBudget)
      : DEFAULT_DEMO_SETTINGS.monthlyBudget;

  const currencyDisplay =
    s.currencyDisplay === 'INR_INTL' || s.currencyDisplay === 'INR_CODE'
      ? s.currencyDisplay
      : 'INR_IN';

  const theme = s.theme === 'light' ? 'light' : 'dark';

  return {
    monthlyBudget,
    currencyDisplay,
    theme,
  };
}

function safeReadKey(
  storage: StorageLike,
  key: string
): { raw: string | null; parsed: unknown; present: boolean; error: string | null } {
  try {
    const raw = storage.getItem(key);
    if (raw === null) {
      return { raw: null, parsed: undefined, present: false, error: null };
    }
    return { raw, parsed: JSON.parse(raw), present: true, error: null };
  } catch {
    return {
      raw: null,
      parsed: undefined,
      present: true,
      error: 'Local storage could not be read cleanly. Default values were loaded safely.',
    };
  }
}

export function safeWriteStorageKey(
  key: string,
  value: unknown,
  storage: StorageLike | null = getBrowserStorage()
): string | null {
  if (!storage) {
    return 'Browser local storage is unavailable. Changes will remain for this session only.';
  }
  try {
    // If the key currently holds corrupted JSON, archive a raw backup before replacing it.
    const existingRaw = storage.getItem(key);
    if (existingRaw !== null) {
      try {
        JSON.parse(existingRaw);
      } catch {
        try {
          storage.setItem(`${key}_corrupt_backup`, existingRaw);
        } catch {
          // Best-effort backup only
        }
      }
    }

    storage.setItem(key, JSON.stringify(value));
    storage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
    return null;
  } catch {
    return 'Unable to save changes to browser storage (quota or privacy restriction).';
  }
}

export function loadPersistedFinanceState(
  storage: StorageLike | null = getBrowserStorage(),
  todayStr: string = getTodayLocalDate()
): PersistedFinanceState {
  if (!storage) {
    return {
      transactions: createDemoTransactions(),
      goals: createDemoGoals(),
      settings: DEFAULT_DEMO_SETTINGS,
      warning: 'Browser local storage is unavailable. Changes will remain for this session only.',
    };
  }

  try {
    const initialized = storage.getItem(STORAGE_KEYS.INITIALIZED);
    const txRead = safeReadKey(storage, STORAGE_KEYS.TRANSACTIONS);
    const goalRead = safeReadKey(storage, STORAGE_KEYS.GOALS);
    const settingsRead = safeReadKey(storage, STORAGE_KEYS.SETTINGS);

    const hasAnyStoredData = txRead.present || goalRead.present || settingsRead.present;

    // Genuine first-time initialization ONLY when never initialized AND no stored data exists.
    if (!initialized && !hasAnyStoredData) {
      const demoTransactions = createDemoTransactions();
      const demoGoals = createDemoGoals();
      const demoSettings = DEFAULT_DEMO_SETTINGS;
      try {
        storage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
        storage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(demoTransactions));
        storage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(demoGoals));
        storage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(demoSettings));
      } catch {
        return {
          transactions: demoTransactions,
          goals: demoGoals,
          settings: demoSettings,
          warning:
            'Unable to save changes to browser storage (quota or privacy restriction).',
        };
      }
      return {
        transactions: demoTransactions,
        goals: demoGoals,
        settings: demoSettings,
        warning: null,
      };
    }

    // If user data already exists without the initialized flag, preserve user data and repair flag.
    if (!initialized && hasAnyStoredData) {
      try {
        storage.setItem(STORAGE_KEYS.INITIALIZED, 'true');
      } catch {
        // Ignore flag write failure; user data in memory remains intact.
      }
    }

    const transactions =
      txRead.error === null && txRead.present ? sanitizeTransactions(txRead.parsed) : [];
    const goals =
      goalRead.error === null && goalRead.present ? sanitizeGoals(goalRead.parsed, todayStr) : [];
    const settings =
      settingsRead.error === null && settingsRead.present
        ? sanitizeSettings(settingsRead.parsed)
        : DEFAULT_DEMO_SETTINGS;

    const warning = txRead.error || goalRead.error || settingsRead.error;

    return {
      transactions,
      goals,
      settings,
      warning,
    };
  } catch {
    return {
      transactions: createDemoTransactions(),
      goals: createDemoGoals(),
      settings: DEFAULT_DEMO_SETTINGS,
      warning: 'Browser local storage is unavailable. Changes will remain for this session only.',
    };
  }
}
