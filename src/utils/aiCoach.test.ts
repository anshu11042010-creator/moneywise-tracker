import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CoachView } from '../components/CoachView';
import { FinanceProvider } from '../context/FinanceContext';
import type { AppSettings, SavingsGoal, Transaction } from '../types/finance';
import { checkCoachHealth, streamCoachReply } from './aiCoachClient';
import {
  buildLocalCoachFallback,
  LOCAL_COACH_UNSUPPORTED_REPLY,
} from './aiCoachLocalFallback';
import { analyzeCoachQuery, validateCoachResponse } from './aiCoachQuery';
import {
  buildVerifiedCoachSnapshot,
  clearCoachMessages,
  COACH_CHAT_STORAGE_KEY,
  loadCoachMessages,
  sanitizeCoachMessages,
  saveCoachMessages,
  type CoachChatMessage,
} from './aiCoachContext';
import {
  appendMessageToConversation,
  clearAllCoachHistoryStore,
  COACH_HISTORY_STORAGE_KEY,
  createNewConversation,
  deleteConversationInStore,
  filterConversationsByQuery,
  groupConversationsByDate,
  loadCoachHistoryStore,
  renameConversationInStore,
  saveCoachHistoryStore,
  startNewConversationInStore,
  type CoachHistoryStore,
} from './coachHistoryStorage';
import { shiftLocalDate } from './date';
import {
  computeAnalyticsDatasets,
  computeBudgetSummary,
  computeFinancialTotals,
  computeMoneyCoachTips,
  computeNoSpendStreak,
  computeSmartAlerts,
} from './financeEngine';
import { STORAGE_KEYS, type StorageLike } from './persistence';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  dump(): Record<string, string>;
} {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
    dump() {
      return Object.fromEntries(map.entries());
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
      COACH_CHAT_STORAGE_KEY,
      COACH_HISTORY_STORAGE_KEY,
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
  monthlyBudget: 2000,
  currencyDisplay: 'INR_IN',
  theme: 'light',
};

function buildSnapshotHelper(
  transactions: Transaction[],
  goals: SavingsGoal[],
  settings: AppSettings,
  todayStr: string = TODAY
) {
  const totals = computeFinancialTotals(transactions, goals);
  const budgetSummary = computeBudgetSummary(transactions, settings.monthlyBudget, todayStr);
  const streak = computeNoSpendStreak(transactions, todayStr);
  const alerts = computeSmartAlerts(transactions, goals, settings, todayStr);
  const coachTips = computeMoneyCoachTips(transactions, goals, settings, todayStr);
  const analytics = computeAnalyticsDatasets(transactions, goals, todayStr);

  return buildVerifiedCoachSnapshot({
    transactions,
    goals,
    settings,
    totals,
    budgetSummary,
    streak,
    alerts,
    coachTips,
    analytics,
    todayStr,
  });
}

test('A1. Verified snapshot passes exact central-engine figures, month comparison, category spending, and multiple goals', () => {
  const transactions: Transaction[] = [
    {
      id: 'tx-prev-inc',
      date: '2026-05-05',
      type: 'income',
      category: 'Pocket Money',
      amount: 3000,
      note: 'May pocket money',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-prev-food',
      date: '2026-05-12',
      type: 'expense',
      category: 'Food',
      amount: 1000,
      note: 'May meals',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-curr-inc',
      date: '2026-06-02',
      type: 'income',
      category: 'Salary',
      amount: 4000,
      note: 'June stipend',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-curr-food',
      date: '2026-06-10',
      type: 'expense',
      category: 'Food',
      amount: 1600,
      note: 'June canteen & snacks',
      createdAt: CREATED_AT,
    },
    {
      id: 'tx-curr-travel',
      date: '2026-06-14',
      type: 'expense',
      category: 'Travel',
      amount: 600,
      note: 'Metro & cab',
      createdAt: CREATED_AT,
    },
  ];

  const goals: SavingsGoal[] = [
    {
      id: 'g-1',
      name: 'New Cycle',
      targetAmount: 3000,
      allocatedAmount: 1500,
      targetDate: shiftLocalDate(TODAY, 30),
      createdAt: '2026-06-01',
    },
    {
      id: 'g-2',
      name: 'Books Set',
      targetAmount: 1000,
      allocatedAmount: 1000,
      targetDate: shiftLocalDate(TODAY, 15),
      createdAt: '2026-06-01',
    },
    {
      id: 'g-3',
      name: 'Overdue Trip',
      targetAmount: 800,
      allocatedAmount: 200,
      targetDate: shiftLocalDate(TODAY, -3),
      createdAt: '2026-05-10',
    },
  ];

  const snapshot = buildSnapshotHelper(transactions, goals, DEFAULT_SETTINGS, TODAY);

  assert.equal(snapshot.totals.totalIncome, 7000);
  assert.equal(snapshot.totals.totalExpenses, 3200);
  assert.equal(snapshot.totals.currentBalance, 3800);
  assert.equal(snapshot.totals.totalAllocatedSavings, 2700);
  assert.equal(snapshot.totals.availableToAllocate, 1100);

  // Month-over-month comparison
  assert.equal(snapshot.currentMonth.expenses, 2200);
  assert.equal(snapshot.previousMonth.expenses, 1000);
  assert.equal(snapshot.previousMonth.expenseDeltaAmount, 1200);
  assert.equal(snapshot.previousMonth.expenseDeltaPct, 120);
  const foodChange = snapshot.previousMonth.topCategoryChanges.find((c) => c.category === 'Food');
  assert.ok(foodChange);
  assert.equal(foodChange!.deltaAmount, 600);
  assert.equal(foodChange!.deltaPct, 60);

  // Exceeded budget keeps negative remainingBudget
  assert.equal(snapshot.budget.status, 'exceeded');
  assert.equal(snapshot.budget.remainingBudget, -200);
  assert.equal(snapshot.budget.remainingBudgetFormatted, '-₹200');

  // Multiple goals independent metrics
  assert.equal(snapshot.savingsGoals.length, 3);
  const cycle = snapshot.savingsGoals.find((g) => g.id === 'g-1')!;
  const books = snapshot.savingsGoals.find((g) => g.id === 'g-2')!;
  const trip = snapshot.savingsGoals.find((g) => g.id === 'g-3')!;
  assert.equal(cycle.dailySavingsRequired, 50);
  assert.equal(books.status, 'completed');
  assert.equal(trip.status, 'overdue');

  // Recent transactions newest first
  assert.equal(snapshot.recentTransactions[0].id, 'tx-curr-travel');

  // Grounded local coach embeds exact verified figures without inventing anything
  const balReply = buildLocalCoachFallback('What is my balance?', snapshot);
  assert.ok(balReply.includes('₹3,800'));
  const budgetReply = buildLocalCoachFallback('Am I following my budget?', snapshot);
  assert.ok(budgetReply.includes('-₹200'));
});

test('A2. Empty transaction history, zero income, and negative balance produce safe snapshot flags without NaN/Infinity', () => {
  const emptySnapshot = buildSnapshotHelper([], [], { ...DEFAULT_SETTINGS, monthlyBudget: 0 }, TODAY);
  assert.equal(emptySnapshot.dataFlags.hasTransactions, false);
  assert.equal(emptySnapshot.dataFlags.hasIncome, false);
  assert.equal(emptySnapshot.dataFlags.hasGoals, false);
  assert.equal(emptySnapshot.dataFlags.hasBudget, false);
  assert.equal(emptySnapshot.totals.currentBalance, 0);
  assert.equal(emptySnapshot.totals.allTimeSavingsRatePct, 0);
  assert.equal(emptySnapshot.currentMonth.savingsRatePct, 0);

  const zeroIncomeNegativeTxs: Transaction[] = [
    {
      id: 'tx-only-exp',
      date: TODAY,
      type: 'expense',
      category: 'Food',
      amount: 450.5,
      note: 'Lunch',
      createdAt: CREATED_AT,
    },
  ];
  const negativeSnapshot = buildSnapshotHelper(zeroIncomeNegativeTxs, [], DEFAULT_SETTINGS, TODAY);
  assert.equal(negativeSnapshot.dataFlags.hasTransactions, true);
  assert.equal(negativeSnapshot.dataFlags.hasIncome, false);
  assert.equal(negativeSnapshot.dataFlags.isNegativeBalance, true);
  assert.equal(negativeSnapshot.totals.currentBalance, -450.5);
  assert.equal(negativeSnapshot.totals.currentBalanceFormatted, '-₹450.50');
  assert.equal(negativeSnapshot.totals.allTimeSavingsRatePct, 0);
  assert.equal(negativeSnapshot.currentMonth.savingsRatePct, 0);

  const serialized = JSON.stringify(negativeSnapshot);
  assert.equal(serialized.includes('NaN'), false);
  assert.equal(serialized.includes('Infinity'), false);
});

test('A3. Local streamCoachReply rejects empty prompts, supports AbortSignal, and never calls fetch', async () => {
  const validSnapshot = buildSnapshotHelper([], [], DEFAULT_SETTINGS, TODAY);
  const prevFetch = globalThis.fetch;
  globalThis.fetch = (() => {
    throw new Error('fetch should never be called in Local Financial Coach mode');
  }) as typeof fetch;

  try {
    await assert.rejects(
      () =>
        streamCoachReply({
          message: '   ',
          history: [],
          snapshot: validSnapshot,
          onChunk: () => {},
        }),
      /Please enter a question/
    );

    const ac = new AbortController();
    ac.abort();
    await assert.rejects(
      () =>
        streamCoachReply({
          message: 'Hello Coach',
          history: [],
          snapshot: validSnapshot,
          signal: ac.signal,
          onChunk: () => {},
        }),
      /cancelled/
    );

    const health = await checkCoachHealth();
    assert.equal(health.aiAvailable, true);
    assert.equal(health.mode, 'local');
  } finally {
    globalThis.fetch = prevFetch;
  }
});

test('A4. Local Coach replies accurately in English, Hindi (Devanagari), and Hinglish without server dependencies', async () => {
  const snapshot = buildSnapshotHelper(
    [
      {
        id: 'tx-1',
        date: TODAY,
        type: 'income',
        category: 'Pocket Money',
        amount: 2500,
        note: 'Pocket money',
        createdAt: CREATED_AT,
      },
      {
        id: 'tx-2',
        date: TODAY,
        type: 'expense',
        category: 'Food',
        amount: 850,
        note: 'Dinner',
        createdAt: CREATED_AT,
      },
    ],
    [],
    DEFAULT_SETTINGS,
    TODAY
  );

  const chunks: string[] = [];
  const hindiSpend = await streamCoachReply({
    message: 'इस महीने कितना खर्च हुआ?',
    history: [],
    snapshot,
    onChunk: (c) => chunks.push(c),
  });
  assert.ok(hindiSpend.includes('₹850'));
  assert.ok(/[\u0900-\u097F]/.test(hindiSpend));
  assert.equal(chunks.join(''), hindiSpend);

  const hinglishBal = buildLocalCoachFallback('Mere paas kitne paise hain?', snapshot);
  assert.ok(hinglishBal.includes('₹1,650'));

  const englishIncome = buildLocalCoachFallback('What is my total income?', snapshot);
  assert.ok(englishIncome.includes('₹2,500'));
});

test('A5. Chat history persists cleanly, survives corruption, and CoachView renders with zero NaN/Infinity', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEYS.INITIALIZED]: '1',
    [STORAGE_KEYS.TRANSACTIONS]: JSON.stringify([
      {
        id: 'c-tx-1',
        date: TODAY,
        type: 'income',
        category: 'Pocket Money',
        amount: 2000,
        note: 'Pocket money',
        createdAt: CREATED_AT,
      },
      {
        id: 'c-tx-2',
        date: TODAY,
        type: 'expense',
        category: 'Food',
        amount: 650,
        note: 'Cafeteria',
        createdAt: CREATED_AT,
      },
    ]),
    [STORAGE_KEYS.GOALS]: JSON.stringify([]),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify(DEFAULT_SETTINGS),
  });

  const chatHistory: CoachChatMessage[] = [
    {
      id: 'm1',
      role: 'user',
      content: 'Mera budget kaisa chal raha hai?',
      createdAt: CREATED_AT,
    },
    {
      id: 'm2',
      role: 'assistant',
      content: '**Facts:** Aapne is mahine ₹650 kharch kiye hain aur ₹1,350 budget bacha hai.',
      createdAt: CREATED_AT,
    },
  ];
  saveCoachMessages(chatHistory, storage);
  const loaded = loadCoachMessages(storage);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].content, 'Mera budget kaisa chal raha hai?');

  // Corrupted entries are filtered safely
  const sanitized = sanitizeCoachMessages([
    { id: 'ok', role: 'user', content: 'Hi', createdAt: CREATED_AT },
    { id: '', role: 'user', content: 'Missing id' },
    { id: 'bad-role', role: 'system', content: 'Bad role' },
    'not-an-object',
  ]);
  assert.equal(sanitized.length, 1);

  const cleanup = installTestBrowserEnv(storage);
  try {
    const html = renderToStaticMarkup(
      React.createElement(FinanceProvider, {
        children: React.createElement(CoachView),
      })
    );
    assert.ok(html.includes('AI Financial Coach'));
    assert.ok(html.includes('Mera budget kaisa chal raha hai?'));
    assert.ok(html.includes('₹1,350'));
    assert.ok(html.includes('Local Rule-Based Recommendations'));
    assert.ok(html.includes('Smart Financial Alerts'));
    assert.equal(html.includes('NaN'), false);
    assert.equal(html.includes('Infinity'), false);
  } finally {
    cleanup();
  }

  // Clearing chat history leaves transactions & settings completely untouched
  clearCoachMessages(storage);
  assert.equal(loadCoachMessages(storage).length, 0);
  assert.ok(storage.getItem(STORAGE_KEYS.TRANSACTIONS)?.includes('c-tx-1'));
});

test('A6. Local Financial Coach covers all 12 core intents, multi-turn follow-ups, and exact out-of-scope fallback', async () => {
  const snapshot = buildSnapshotHelper(
    [
      {
        id: 'tx-1',
        date: TODAY,
        type: 'income',
        category: 'Pocket Money',
        amount: 4000,
        note: 'Monthly pocket money',
        createdAt: CREATED_AT,
      },
      {
        id: 'tx-2',
        date: TODAY,
        type: 'expense',
        category: 'Food',
        amount: 900,
        note: 'Cafeteria & snacks',
        createdAt: CREATED_AT,
      },
      {
        id: 'tx-3',
        date: TODAY,
        type: 'expense',
        category: 'Travel',
        amount: 350,
        note: 'Metro card',
        createdAt: CREATED_AT,
      },
    ],
    [
      {
        id: 'g-1',
        name: 'Headphones',
        targetAmount: 2000,
        allocatedAmount: 800,
        targetDate: shiftLocalDate(TODAY, 24),
        createdAt: '2026-06-01',
      },
    ],
    DEFAULT_SETTINGS,
    TODAY
  );

  // 1. Greeting without dumping unrelated stats
  const greeting = await streamCoachReply({
    message: 'Hello Coach',
    history: [],
    snapshot,
    onChunk: () => {},
  });
  assert.ok(greeting.includes('MoneyWise'));
  assert.equal(greeting.includes('₹4,000'), false);

  // 2. Capabilities
  const caps = buildLocalCoachFallback('What can you do?', snapshot);
  assert.ok(caps.includes('Balance'));
  assert.ok(caps.includes('Savings Goals'));

  // 3. Balance, Income, Total Expenses, Monthly Spend, Category Breakdown, Budget
  assert.ok(buildLocalCoachFallback('What is my balance?', snapshot).includes('₹2,750'));
  assert.ok(buildLocalCoachFallback('What is my total income?', snapshot).includes('₹4,000'));
  assert.ok(buildLocalCoachFallback('What are my total expenses?', snapshot).includes('₹1,250'));
  assert.ok(buildLocalCoachFallback('How much did I spend this month?', snapshot).includes('₹1,250'));
  const catSpend = buildLocalCoachFallback('Where am I spending the most?', snapshot);
  assert.ok(catSpend.includes('Food'));
  assert.ok(catSpend.includes('₹900'));
  const budgetStatus = buildLocalCoachFallback('Am I following my budget?', snapshot);
  assert.ok(budgetStatus.includes('₹750'));

  // 4. Goals progress & daily savings requirement
  const goalProgress = buildLocalCoachFallback('What is my savings goal progress?', snapshot);
  assert.ok(goalProgress.includes('Headphones'));
  assert.ok(goalProgress.includes('40%'));
  const dailyTarget = buildLocalCoachFallback('How much should I save daily?', snapshot);
  assert.ok(dailyTarget.includes('₹50'));

  // 5. Practical savings advice
  const saveMore = buildLocalCoachFallback('How can I save more?', snapshot);
  assert.ok(saveMore.includes('Food'));
  assert.ok(saveMore.includes('₹1,950'));

  // 6. Basic financial education in simple Hindi
  const hindiBudget = buildLocalCoachFallback('Explain budgeting in simple Hindi', snapshot);
  assert.ok(/[\u0900-\u097F]/.test(hindiBudget));
  assert.ok(hindiBudget.includes('बजट'));

  // 7. Follow-up What-If & repeat
  const whatIf = buildLocalCoachFallback('Aur agar main ₹100 extra bachau?', snapshot, [
    { role: 'user', content: 'Mujhe ek savings plan banao.' },
    { role: 'assistant', content: 'Aap ₹50/day save kar sakte hain.' },
  ]);
  assert.ok(whatIf.includes('₹3,000'));
  assert.ok(whatIf.includes('What-If Savings Simulator'));

  // 8. Unsupported out-of-scope questions return exact honest message
  for (const offTopic of [
    'Who won the IPL match yesterday?',
    'What is the capital of France?',
    'Explain quantum physics',
  ]) {
    assert.equal(buildLocalCoachFallback(offTopic, snapshot), LOCAL_COACH_UNSUPPORTED_REPLY);
  }
  assert.equal(
    buildLocalCoachFallback('Tell a joke', snapshot, [
      { role: 'user', content: 'What is my balance?' },
      { role: 'assistant', content: 'Your current balance is ₹2,750.' },
    ]),
    LOCAL_COACH_UNSUPPORTED_REPLY
  );
});

test('A7. Coach handles chunked browser-mode streaming without network calls or error states', async () => {
  const snapshot = buildSnapshotHelper([], [], DEFAULT_SETTINGS, TODAY);
  const chunks: string[] = [];
  const reply = await streamCoachReply({
    message: 'How do I create a savings goal in MoneyWise?',
    history: [],
    snapshot,
    chunkDelayMs: 1,
    onChunk: (delta) => chunks.push(delta),
  });

  assert.ok(chunks.length >= 1);
  assert.equal(chunks.join(''), reply);
  assert.ok(reply.includes('New Savings Goal'));
  assert.equal(reply.toLowerCase().includes('network error'), false);
  assert.equal(reply.toLowerCase().includes('server error'), false);
});

test('A8. Versioned Coach History v2 supports New Chat, multi-turn persistence, reload, reopen, rename, delete, search, date groups, and Clear All without touching financial data', () => {
  const storage = createMemoryStorage({
    [STORAGE_KEYS.INITIALIZED]: '1',
    [STORAGE_KEYS.TRANSACTIONS]: JSON.stringify([
      {
        id: 'fin-tx-1',
        date: TODAY,
        type: 'income',
        category: 'Pocket Money',
        amount: 3500,
        note: 'Pocket money',
        createdAt: CREATED_AT,
      },
    ]),
    [STORAGE_KEYS.GOALS]: JSON.stringify([]),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify(DEFAULT_SETTINGS),
  });

  // 1. Start initial conversation & send multiple messages
  let { store } = loadCoachHistoryStore(storage);
  const conv1Id = store.activeConversationId!;
  store = appendMessageToConversation(store, conv1Id, {
    id: 'msg-1',
    conversationId: conv1Id,
    role: 'user',
    content: 'How much did I spend on Food this month?',
    createdAt: '2026-06-15T10:00:00.000Z',
    status: 'sent',
  });
  store = appendMessageToConversation(store, conv1Id, {
    id: 'msg-2',
    conversationId: conv1Id,
    role: 'assistant',
    content: 'You have spent ₹0 on Food so far in June.',
    createdAt: '2026-06-15T10:00:04.000Z',
    status: 'delivered',
  });
  // Duplicate message ID is safely ignored
  store = appendMessageToConversation(store, conv1Id, {
    id: 'msg-2',
    conversationId: conv1Id,
    role: 'assistant',
    content: 'Duplicate should not be added',
    createdAt: '2026-06-15T10:00:05.000Z',
    status: 'delivered',
  });
  assert.equal(store.conversations[0].messages.length, 2);
  assert.equal(store.conversations[0].title, 'How much did I spend on Food this month?');

  // 2. Create a New Chat & add messages
  store = startNewConversationInStore(store);
  const conv2Id = store.activeConversationId!;
  assert.notEqual(conv2Id, conv1Id);
  store = appendMessageToConversation(store, conv2Id, {
    id: 'msg-3',
    conversationId: conv2Id,
    role: 'user',
    content: 'Mera daily savings target kya hona chahiye?',
    createdAt: '2026-06-15T11:00:00.000Z',
    status: 'sent',
  });
  store = appendMessageToConversation(store, conv2Id, {
    id: 'msg-4',
    conversationId: conv2Id,
    role: 'assistant',
    content: 'Aap har din ₹100 save kar sakte hain.',
    createdAt: '2026-06-15T11:00:03.000Z',
    status: 'delivered',
  });
  assert.equal(saveCoachHistoryStore(store, storage), null);

  // 3. Simulate browser refresh & confirm both conversations persist in order without mixing
  const reloaded = loadCoachHistoryStore(storage);
  assert.equal(reloaded.warning, null);
  assert.equal(reloaded.store.conversations.length, 2);
  const reloadedConv1 = reloaded.store.conversations.find((c) => c.id === conv1Id)!;
  const reloadedConv2 = reloaded.store.conversations.find((c) => c.id === conv2Id)!;
  assert.equal(reloadedConv1.messages.length, 2);
  assert.equal(reloadedConv2.messages.length, 2);
  assert.equal(reloadedConv1.messages[0].conversationId, conv1Id);
  assert.equal(reloadedConv2.messages[0].conversationId, conv2Id);

  // 4. Reopen old conversation & continue it with new follow-up message
  let activeStore: CoachHistoryStore = { ...reloaded.store, activeConversationId: conv1Id };
  activeStore = appendMessageToConversation(activeStore, conv1Id, {
    id: 'msg-5',
    conversationId: conv1Id,
    role: 'user',
    content: 'What about Travel?',
    createdAt: '2026-06-15T12:00:00.000Z',
    status: 'sent',
  });
  assert.equal(
    activeStore.conversations.find((c) => c.id === conv1Id)!.messages.length,
    3
  );
  assert.equal(
    activeStore.conversations.find((c) => c.id === conv2Id)!.messages.length,
    2
  );

  // 5. Rename conversation & verify custom title persists across subsequent messages
  activeStore = renameConversationInStore(activeStore, conv1Id, 'Monthly Food & Travel Review');
  assert.equal(
    activeStore.conversations.find((c) => c.id === conv1Id)!.title,
    'Monthly Food & Travel Review'
  );
  saveCoachHistoryStore(activeStore, storage);

  // 6. Search across titles & messages
  const searchByTitle = filterConversationsByQuery(activeStore.conversations, 'Travel Review');
  assert.equal(searchByTitle.length, 1);
  assert.equal(searchByTitle[0].id, conv1Id);
  const searchByMessage = filterConversationsByQuery(activeStore.conversations, 'daily savings');
  assert.equal(searchByMessage.length, 1);
  assert.equal(searchByMessage[0].id, conv2Id);

  // 7. Date grouping (Today, Yesterday, Previous 7 Days, Older)
  const datedConvs = [
    { ...createNewConversation('2026-06-15T09:00:00'), id: 'c-today', updatedAt: '2026-06-15T09:00:00' },
    { ...createNewConversation('2026-06-14T09:00:00'), id: 'c-yest', updatedAt: '2026-06-14T09:00:00' },
    { ...createNewConversation('2026-06-10T09:00:00'), id: 'c-week', updatedAt: '2026-06-10T09:00:00' },
    { ...createNewConversation('2026-05-20T09:00:00'), id: 'c-old', updatedAt: '2026-05-20T09:00:00' },
  ];
  const groups = groupConversationsByDate(datedConvs, TODAY);
  assert.deepEqual(
    groups.map((g) => g.label),
    ['Today', 'Yesterday', 'Previous 7 Days', 'Older']
  );

  // 8. Delete one conversation -> other conversation & financial data untouched
  activeStore = deleteConversationInStore(activeStore, conv2Id);
  assert.equal(activeStore.conversations.length, 1);
  assert.equal(activeStore.conversations[0].id, conv1Id);
  assert.ok(storage.getItem(STORAGE_KEYS.TRANSACTIONS)?.includes('fin-tx-1'));

  // 9. Clear All Chat History -> financial data remains untouched
  const cleared = clearAllCoachHistoryStore(storage);
  assert.equal(cleared.warning, null);
  assert.equal(cleared.store.conversations.length, 1);
  assert.equal(cleared.store.conversations[0].messages.length, 0);
  assert.ok(storage.getItem(STORAGE_KEYS.TRANSACTIONS)?.includes('fin-tx-1'));
  assert.ok(storage.getItem(STORAGE_KEYS.SETTINGS)?.includes('2000'));
});

test('A9. Legacy v1 chat history migrates cleanly to v2, corrupt v2 JSON is backed up, and CoachView renders History Panel', () => {
  const legacyStorage = createMemoryStorage({
    [STORAGE_KEYS.INITIALIZED]: '1',
    [STORAGE_KEYS.TRANSACTIONS]: JSON.stringify([]),
    [STORAGE_KEYS.GOALS]: JSON.stringify([]),
    [STORAGE_KEYS.SETTINGS]: JSON.stringify(DEFAULT_SETTINGS),
    [COACH_CHAT_STORAGE_KEY]: JSON.stringify([
      {
        id: 'leg-1',
        role: 'user',
        content: 'Can I afford a new cycle?',
        createdAt: '2026-06-14T14:00:00.000Z',
      },
      {
        id: 'leg-2',
        role: 'assistant',
        content: 'Let us check your current balance and goal target.',
        createdAt: '2026-06-14T14:00:04.000Z',
      },
    ]),
  });

  const migrated = loadCoachHistoryStore(legacyStorage);
  assert.equal(migrated.warning, null);
  assert.equal(migrated.store.conversations.length, 1);
  assert.equal(migrated.store.conversations[0].title, 'Can I afford a new cycle?');
  assert.equal(migrated.store.conversations[0].messages.length, 2);
  assert.ok(legacyStorage.getItem(COACH_HISTORY_STORAGE_KEY));

  // Verify CoachView renders Chat History panel & migrated message
  const cleanup = installTestBrowserEnv(legacyStorage);
  try {
    const html = renderToStaticMarkup(
      React.createElement(FinanceProvider, {
        children: React.createElement(CoachView),
      })
    );
    assert.ok(html.includes('Chat History'));
    assert.ok(html.includes('New Chat'));
    assert.ok(html.includes('Can I afford a new cycle?'));
    assert.ok(html.includes('Search chat history'));
    assert.ok(html.includes('Hide chat history sidebar'));
    assert.ok(html.includes('Show chat history sidebar'));
    assert.ok(html.includes('Conversation options for Can I afford a new cycle?'));
  } finally {
    cleanup();
  }

  // Corrupt v2 JSON triggers backup + graceful recovery
  const corruptStorage = createMemoryStorage({
    [COACH_HISTORY_STORAGE_KEY]: '{broken-json',
  });
  const recovered = loadCoachHistoryStore(corruptStorage);
  assert.ok(recovered.warning);
  assert.equal(corruptStorage.getItem(`${COACH_HISTORY_STORAGE_KEY}_corrupt_backup`), '{broken-json');
  assert.equal(recovered.store.conversations.length, 1);
});

test('A10. Query analyzer & local coach handle all 4 question categories, English/Hindi/Hinglish, typos, follow-ups, and repeat requests', () => {
  const snapshot = buildSnapshotHelper(
    [
      {
        id: 't1',
        date: TODAY,
        type: 'income',
        category: 'Pocket Money',
        amount: 3000,
        note: 'Pocket money',
        createdAt: CREATED_AT,
      },
      {
        id: 't2',
        date: TODAY,
        type: 'expense',
        category: 'Food',
        amount: 1200,
        note: 'Snacks',
        createdAt: CREATED_AT,
      },
    ],
    [
      {
        id: 'g1',
        name: 'Laptop Fund',
        targetAmount: 5000,
        allocatedAmount: 1000,
        targetDate: shiftLocalDate(TODAY, 40),
        createdAt: CREATED_AT,
      },
    ],
    DEFAULT_SETTINGS,
    TODAY
  );

  // 1 & 2: Greetings & capabilities do NOT inject personal financial snapshot figures
  const greeting = analyzeCoachQuery('Hello Coach');
  assert.equal(greeting.category, 'general_conversation');
  assert.equal(greeting.isGreeting, true);
  assert.equal(greeting.needsPersonalFinancialContext, false);
  assert.equal(buildLocalCoachFallback('Hello Coach', snapshot).includes('₹3,000'), false);

  const capabilities = analyzeCoachQuery('Tum kya kar sakte ho?');
  assert.equal(capabilities.category, 'general_conversation');
  assert.equal(capabilities.isCapabilitiesQuery, true);
  assert.equal(capabilities.language, 'hinglish');
  assert.equal(capabilities.needsPersonalFinancialContext, false);

  // 3, 4, 5: Personal finance questions (English, Hinglish, Devanagari Hindi)
  const howMuchLeft = analyzeCoachQuery('How much money do I have left?');
  assert.equal(howMuchLeft.category, 'personal_finance');
  assert.equal(howMuchLeft.language, 'english');
  assert.equal(howMuchLeft.needsPersonalFinancialContext, true);
  assert.ok(buildLocalCoachFallback('How much money do I have left?', snapshot).includes('₹1,800'));

  const hinglishBal = analyzeCoachQuery('Mere paas kitne paise hain?');
  assert.equal(hinglishBal.category, 'personal_finance');
  assert.equal(hinglishBal.language, 'hinglish');
  assert.equal(hinglishBal.needsPersonalFinancialContext, true);

  const devanagariSpend = analyzeCoachQuery('इस महीने मेरा खर्च कितना हुआ?');
  assert.equal(devanagariSpend.category, 'personal_finance');
  assert.equal(devanagariSpend.language, 'hindi');
  assert.equal(devanagariSpend.needsPersonalFinancialContext, true);

  // 6 & 9: General Financial Education does NOT dump personal snapshot
  const budgetDef = analyzeCoachQuery('Budget kya hota hai?');
  assert.equal(budgetDef.category, 'financial_education');
  assert.equal(budgetDef.language, 'hinglish');
  assert.equal(budgetDef.needsPersonalFinancialContext, false);
  assert.equal(buildLocalCoachFallback('Budget kya hota hai?', snapshot).includes('₹1,800'), false);

  const compoundDef = analyzeCoachQuery('What is compound interest?');
  assert.equal(compoundDef.category, 'financial_education');
  assert.equal(compoundDef.language, 'english');
  assert.equal(compoundDef.needsPersonalFinancialContext, false);
  assert.ok(buildLocalCoachFallback('What is compound interest?', snapshot).includes('principal'));

  // 7 & 8: Savings plan + contextual what-if follow-up
  const savingsPlan = analyzeCoachQuery('Mujhe ek savings plan banao.');
  assert.equal(savingsPlan.category, 'personal_finance');
  assert.equal(savingsPlan.needsPersonalFinancialContext, true);

  const whatIfFollowUp = analyzeCoachQuery('Aur agar main ₹100 extra bachau?', [
    { role: 'user', content: 'Mujhe ek savings plan banao.' },
    { role: 'assistant', content: 'Aap har mahine ₹800 bacha sakte hain.' },
  ]);
  assert.equal(whatIfFollowUp.category, 'personal_finance');
  assert.equal(whatIfFollowUp.isFollowUp, true);
  assert.equal(whatIfFollowUp.needsPersonalFinancialContext, true);

  // 10: Explicit simple Hindi request even when typed in Roman script
  const simpleHindiEdu = analyzeCoachQuery('Mujhe samajh nahi aaya, simple Hindi mein batao.', [
    { role: 'user', content: 'What is compound interest?' },
    { role: 'assistant', content: 'Compound interest is interest on principal plus accumulated interest.' },
  ]);
  assert.equal(simpleHindiEdu.isRepeatOrSimplifyRequest, true);
  assert.equal(simpleHindiEdu.explicitLanguageRequest, 'hindi');
  assert.equal(simpleHindiEdu.language, 'hindi');
  assert.equal(simpleHindiEdu.needsPersonalFinancialContext, false);
  const simpleHindiReply = buildLocalCoachFallback(
    'Mujhe samajh nahi aaya, simple Hindi mein batao.',
    snapshot,
    [
      { role: 'user', content: 'What is compound interest?' },
      { role: 'assistant', content: 'Compound interest is interest on principal plus accumulated interest.' },
    ]
  );
  assert.ok(/[\u0900-\u097F]/.test(simpleHindiReply));

  // 11: MoneyWise app help
  const appHelp = analyzeCoachQuery('MoneyWise mein goal kaise banate hain?');
  assert.equal(appHelp.category, 'app_help');
  assert.equal(appHelp.needsPersonalFinancialContext, false);
  const appHelpReply = buildLocalCoachFallback('MoneyWise mein goal kaise banate hain?', snapshot);
  assert.ok(appHelpReply.includes('New Savings Goal'));
  assert.equal(appHelpReply.includes('₹1,800'), false);

  // 12: Repeat previous personal finance answer
  const repeatPersonal = analyzeCoachQuery('Mere pichhle question ka answer dobara samjhao.', [
    { role: 'user', content: 'Mere paas kitne paise hain?' },
    { role: 'assistant', content: 'Aapke paas ₹1,800 balance hai.' },
  ]);
  assert.equal(repeatPersonal.isRepeatOrSimplifyRequest, true);
  assert.equal(repeatPersonal.needsPersonalFinancialContext, true);

  // Typo tolerance & unclear check
  const typoBalance = analyzeCoachQuery('whats my balence');
  assert.equal(typoBalance.category, 'personal_finance');
  assert.equal(typoBalance.needsPersonalFinancialContext, true);
  assert.ok(buildLocalCoachFallback('whats my balence', snapshot).includes('₹1,800'));

  const unclear = analyzeCoachQuery('hmm?');
  assert.equal(unclear.isUnclear, true);
});

test('A11. Local Financial Coach handles verified ledger queries, app help, and response sanitization cleanly', () => {
  const snapshot = buildSnapshotHelper(
    [
      {
        id: 't1',
        date: TODAY,
        type: 'income',
        category: 'Pocket Money',
        amount: 3000,
        note: 'Pocket money',
        createdAt: CREATED_AT,
      },
      {
        id: 't2',
        date: TODAY,
        type: 'expense',
        category: 'Food',
        amount: 1200,
        note: 'Snacks',
        createdAt: CREATED_AT,
      },
    ],
    [],
    DEFAULT_SETTINGS,
    TODAY
  );

  const balFallback = buildLocalCoachFallback('Mere paas kitne paise hain?', snapshot);
  assert.ok(balFallback.includes('₹1,800'));

  const appFallback = buildLocalCoachFallback('MoneyWise mein goal kaise banate hain?', snapshot);
  assert.ok(appFallback.includes('New Savings Goal'));

  const sanitized = validateCoachResponse(
    'Your balance is ₹1,800.\n\nVERIFIED_FINANCIAL_SNAPSHOT: {"secret":true}'
  );
  assert.equal(sanitized, 'Your balance is ₹1,800.');
});
