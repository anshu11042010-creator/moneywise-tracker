import {
  AlertTriangle,
  Bell,
  Bot,
  CheckCircle2,
  Flame,
  Info,
  Lightbulb,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import { streamCoachReply } from '../utils/aiCoachClient';
import { buildVerifiedCoachSnapshot } from '../utils/aiCoachContext';
import { buildLocalCoachFallback } from '../utils/aiCoachLocalFallback';
import {
  appendMessageToConversation,
  clearAllCoachHistoryStore,
  COACH_HISTORY_STORAGE_KEY,
  createCoachId,
  deleteConversationInStore,
  loadCoachHistoryStore,
  removeMessageFromConversation,
  renameConversationInStore,
  sanitizeCoachHistoryStore,
  saveCoachHistoryStore,
  startNewConversationInStore,
  type CoachConversation,
  type CoachHistoryStore,
  type CoachMessageRecord,
} from '../utils/coachHistoryStorage';
import { getTodayLocalDate } from '../utils/date';
import { ChatHistorySidebar } from './ChatHistorySidebar';
import { ChatHistoryToggle } from './ChatHistoryToggle';
import { CoachMessageContent } from './CoachMessageContent';
import { ConfirmModal } from './ConfirmModal';
import { InnerGlassCard, OuterGlassCard } from './GlassCards';
import { LiquidGlassIcon, type LiquidGlassIconTone } from './LiquidGlassIcon';

const SUGGESTED_PROMPTS = [
  'How much did I spend this month?',
  'Where am I spending the most?',
  'Am I following my budget?',
  'Compare this month with last month',
  'How much should I save daily?',
  'Which expense category should I reduce?',
  'Mera paisa sabse zyada kaha ja raha hai?',
  'इस महीने मेरी बचत और बजट कैसा है?',
];

function formatMessageTime(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function CoachView() {
  const {
    transactions,
    goals,
    settings,
    totals,
    budgetSummary,
    streak,
    alerts,
    coachTips,
    analytics,
    formatAmount,
  } = useFinance();

  const todayStr = getTodayLocalDate();

  const verifiedSnapshot = useMemo(
    () =>
      buildVerifiedCoachSnapshot({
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
      }),
    [transactions, goals, settings, totals, budgetSummary, streak, alerts, coachTips, analytics, todayStr]
  );

  const [initialLoad] = useState(() => loadCoachHistoryStore());
  const [store, setStore] = useState<CoachHistoryStore>(initialLoad.store);
  const [historyWarning, setHistoryWarning] = useState<string | null>(initialLoad.warning);
  const [inputText, setInputText] = useState('');
  const [streamingState, setStreamingState] = useState<{
    conversationId: string;
    text: string;
  } | null>(null);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [pendingDeleteConv, setPendingDeleteConv] = useState<CoachConversation | null>(null);
  const [confirmClearCurrentOpen, setConfirmClearCurrentOpen] = useState(false);
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isSendingRef = useRef(false);
  const storeRef = useRef<CoachHistoryStore>(initialLoad.store);
  const activeStreamRef = useRef<{ conversationId: string; text: string } | null>(null);

  const commitStore = (
    updater: CoachHistoryStore | ((prev: CoachHistoryStore) => CoachHistoryStore)
  ) => {
    const next = typeof updater === 'function' ? updater(storeRef.current) : updater;
    storeRef.current = next;
    const warning = saveCoachHistoryStore(next);
    setHistoryWarning(warning);
    setStore(next);
    return next;
  };

  const activeConversation = useMemo(() => {
    return (
      store.conversations.find((c) => c.id === store.activeConversationId) ??
      store.conversations[0]
    );
  }, [store]);

  const messages = activeConversation?.messages ?? [];
  const isStreaming = streamingState !== null;
  const isStreamingActiveConversation =
    streamingState !== null && streamingState.conversationId === activeConversation?.id;

  const savedConversationCount = useMemo(
    () =>
      store.conversations.filter(
        (c) => c.messages.length > 0 || Boolean(c.isCustomTitle)
      ).length,
    [store.conversations]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== COACH_HISTORY_STORAGE_KEY || event.newValue === null) return;
      if (isSendingRef.current) return;
      try {
        const parsed = JSON.parse(event.newValue);
        const sanitized = sanitizeCoachHistoryStore(parsed);
        if (sanitized.conversations.length > 0) {
          storeRef.current = sanitized;
          setStore(sanitized);
        }
      } catch {
        // Ignore malformed cross-tab storage payloads
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConversation?.id, messages.length, streamingState?.text, isStreaming]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        const streamSnapshot = activeStreamRef.current;
        if (streamSnapshot && streamSnapshot.text.trim()) {
          const partialMsg: CoachMessageRecord = {
            id: createCoachId('msg'),
            conversationId: streamSnapshot.conversationId,
            role: 'assistant',
            content: streamSnapshot.text.trim(),
            createdAt: new Date().toISOString(),
            status: 'delivered',
          };
          const next = appendMessageToConversation(
            storeRef.current,
            streamSnapshot.conversationId,
            partialMsg
          );
          storeRef.current = next;
          saveCoachHistoryStore(next);
        }
      }
    };
  }, []);

  const executeCoachRequest = async (
    targetConversationId: string,
    promptText: string,
    baseMessages: CoachMessageRecord[]
  ) => {
    const historyForApi = baseMessages
      .filter((m) => !m.error && m.content.trim().length > 0)
      .slice(-14)
      .map((m) => ({ role: m.role, content: m.content }));

    const controller = new AbortController();
    abortControllerRef.current = controller;
    activeStreamRef.current = { conversationId: targetConversationId, text: '' };
    setStreamingState({ conversationId: targetConversationId, text: '' });

    try {
      const fullReply = await streamCoachReply({
        message: promptText,
        history: historyForApi,
        snapshot: verifiedSnapshot,
        signal: controller.signal,
        onChunk: (delta) => {
          const nextText = (activeStreamRef.current?.text ?? '') + delta;
          activeStreamRef.current = {
            conversationId: targetConversationId,
            text: nextText,
          };
          setStreamingState({
            conversationId: targetConversationId,
            text: nextText,
          });
        },
      });

      const assistantMsg: CoachMessageRecord = {
        id: createCoachId('msg'),
        conversationId: targetConversationId,
        role: 'assistant',
        content: fullReply,
        createdAt: new Date().toISOString(),
        status: 'delivered',
      };
      commitStore((prev) =>
        prev.conversations.some((c) => c.id === targetConversationId)
          ? appendMessageToConversation(prev, targetConversationId, assistantMsg)
          : prev
      );
    } catch (err) {
      if (controller.signal.aborted) {
        const partial = activeStreamRef.current?.text.trim() ?? '';
        if (partial) {
          const partialMsg: CoachMessageRecord = {
            id: createCoachId('msg'),
            conversationId: targetConversationId,
            role: 'assistant',
            content: partial,
            createdAt: new Date().toISOString(),
            status: 'delivered',
          };
          commitStore((prev) =>
            prev.conversations.some((c) => c.id === targetConversationId)
              ? appendMessageToConversation(prev, targetConversationId, partialMsg)
              : prev
          );
        }
      } else {
        const fallbackText = buildLocalCoachFallback(promptText, verifiedSnapshot, historyForApi);
        const fallbackMsg: CoachMessageRecord = {
          id: createCoachId('msg'),
          conversationId: targetConversationId,
          role: 'assistant',
          content: fallbackText,
          createdAt: new Date().toISOString(),
          status: 'delivered',
        };
        commitStore((prev) =>
          prev.conversations.some((c) => c.id === targetConversationId)
            ? appendMessageToConversation(prev, targetConversationId, fallbackMsg)
            : prev
        );
      }
    } finally {
      abortControllerRef.current = null;
      activeStreamRef.current = null;
      isSendingRef.current = false;
      setStreamingState(null);
    }
  };

  const sendPrompt = async (promptText: string, options?: { fromComposer?: boolean }) => {
    const trimmed = promptText.trim();
    if (!trimmed || isSendingRef.current || isStreaming) return;
    const targetConvId = activeConversation?.id;
    if (!targetConvId) return;

    isSendingRef.current = true;

    const currentConv =
      storeRef.current.conversations.find((c) => c.id === targetConvId) ?? activeConversation;
    const priorMessages = currentConv?.messages ?? [];

    const userMsg: CoachMessageRecord = {
      id: createCoachId('msg'),
      conversationId: targetConvId,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
      status: 'sent',
    };

    commitStore((prev) => appendMessageToConversation(prev, targetConvId, userMsg));

    if (options?.fromComposer) {
      setInputText('');
    }

    await executeCoachRequest(targetConvId, trimmed, priorMessages);
  };

  const retryFailedMessage = async (
    targetConversationId: string,
    failedMsgId: string,
    promptText: string
  ) => {
    const trimmed = promptText.trim();
    if (!trimmed || isSendingRef.current || isStreaming) return;
    isSendingRef.current = true;

    const currentConv = storeRef.current.conversations.find(
      (c) => c.id === targetConversationId
    );
    const currentMessages = currentConv?.messages ?? [];
    const failedIdx = currentMessages.findIndex((m) => m.id === failedMsgId);

    // Exclude the retried user turn itself from API history so it isn't sent twice
    let historySlice = currentMessages.filter((m) => m.id !== failedMsgId);
    if (failedIdx > 0) {
      for (let i = failedIdx - 1; i >= 0; i -= 1) {
        if (
          currentMessages[i].role === 'user' &&
          currentMessages[i].content.trim() === trimmed
        ) {
          historySlice = currentMessages.slice(0, i);
          break;
        }
      }
    }

    commitStore((prev) =>
      removeMessageFromConversation(prev, targetConversationId, failedMsgId)
    );

    await executeCoachRequest(targetConversationId, trimmed, historySlice);
  };

  const handleUseLocalFallback = (
    targetConversationId: string,
    failedMsgId: string,
    promptText: string
  ) => {
    const fallbackText = buildLocalCoachFallback(promptText, verifiedSnapshot);
    const fallbackMsg: CoachMessageRecord = {
      id: createCoachId('msg'),
      conversationId: targetConversationId,
      role: 'assistant',
      content: fallbackText,
      createdAt: new Date().toISOString(),
      status: 'delivered',
    };
    commitStore((prev) => {
      const cleaned = removeMessageFromConversation(prev, targetConversationId, failedMsgId);
      return appendMessageToConversation(cleaned, targetConversationId, fallbackMsg);
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(inputText, { fromComposer: true });
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const stopActiveStreamBeforeSwitch = (discardPartial = false) => {
    if (discardPartial) {
      activeStreamRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      isSendingRef.current = false;
      setStreamingState(null);
    }
  };

  const handleSelectConversation = (conversationId: string) => {
    if (conversationId === activeConversation?.id) {
      setMobileHistoryOpen(false);
      return;
    }
    stopActiveStreamBeforeSwitch();
    commitStore((prev) => ({
      ...prev,
      activeConversationId: conversationId,
    }));
    setMobileHistoryOpen(false);
  };

  const handleNewChat = () => {
    stopActiveStreamBeforeSwitch();
    commitStore((prev) => startNewConversationInStore(prev));
    setMobileHistoryOpen(false);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
  };

  const handleRenameConversation = (conversationId: string, nextTitle: string) => {
    commitStore((prev) => renameConversationInStore(prev, conversationId, nextTitle));
  };

  const handleConfirmDeleteConversation = () => {
    if (!pendingDeleteConv) return;
    if (
      pendingDeleteConv.id === activeConversation?.id ||
      activeStreamRef.current?.conversationId === pendingDeleteConv.id
    ) {
      stopActiveStreamBeforeSwitch(true);
    }
    const deleteId = pendingDeleteConv.id;
    commitStore((prev) => deleteConversationInStore(prev, deleteId));
    setPendingDeleteConv(null);
  };

  const handleClearCurrentConversation = () => {
    if (!activeConversation) return;
    stopActiveStreamBeforeSwitch(true);
    const currentId = activeConversation.id;
    commitStore((prev) => {
      const next = deleteConversationInStore(prev, currentId);
      return startNewConversationInStore(next);
    });
    setConfirmClearCurrentOpen(false);
  };

  const handleClearAllHistory = () => {
    stopActiveStreamBeforeSwitch(true);
    const { store: cleared, warning } = clearAllCoachHistoryStore();
    storeRef.current = cleared;
    setHistoryWarning(warning);
    setStore(cleared);
    setConfirmClearAllOpen(false);
    setMobileHistoryOpen(false);
  };

  const reducedMotion = prefersReducedMotion();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C1917]">
          Money Coach
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-[#6B6257]">
          Built-in Local Financial Coach &amp; rule-based insights grounded in your verified ledger
        </p>
      </div>

      {historyWarning && (
        <InnerGlassCard
          tone="champagne"
          className="px-4 py-2.5 flex items-center gap-2.5 text-xs font-medium text-[#92400E]"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{historyWarning}</span>
        </InnerGlassCard>
      )}

      {/* Money Coach Header Banner */}
      <OuterGlassCard className="p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <LiquidGlassIcon icon={Sparkles} tone="coral" size="lg" shape="circle" interactive />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                Personalized Money Coach
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#5C5349]">
                Ask questions in English, Hindi, or Hinglish. All totals, budgets, and goal math
                are computed by your central ledger and interpreted safely for practical saving steps.
              </p>
            </div>
          </div>

          <InnerGlassCard interactive className="px-3.5 py-2.5 flex items-center gap-3 shrink-0">
            <LiquidGlassIcon icon={Flame} tone="sage" size="sm" shape="circle" />
            <div>
              <p className="text-[11px] text-[#6B6257]">No-Spend Streak</p>
              <p className="font-mono-num text-sm font-bold text-[#1C1917]">
                {streak.currentStreak} {streak.currentStreak === 1 ? 'day' : 'days'} (Best:{' '}
                {streak.bestStreak})
              </p>
            </div>
          </InnerGlassCard>
        </div>
      </OuterGlassCard>

      {/* AI Financial Coach Chat Interface with Collapsible Conversation History Sidebar */}
      <OuterGlassCard className="p-4 sm:p-6" aria-label="AI Financial Coach Chat">
        <div className="flex flex-col lg:flex-row items-stretch">
          <ChatHistorySidebar
            desktopOpen={desktopSidebarOpen}
            mobileOpen={mobileHistoryOpen}
            conversations={store.conversations}
            activeConversationId={activeConversation?.id ?? null}
            todayStr={todayStr}
            disabled={isStreaming}
            reducedMotion={reducedMotion}
            onCloseMobile={() => setMobileHistoryOpen(false)}
            onSelectConversation={handleSelectConversation}
            onNewChat={handleNewChat}
            onRenameConversation={handleRenameConversation}
            onRequestDeleteConversation={(conv) => setPendingDeleteConv(conv)}
            onRequestClearAll={() => setConfirmClearAllOpen(true)}
          />

          {/* Active Conversation Column */}
          <div className="min-w-0 flex-1 flex flex-col gap-4">
            {/* Chat Header */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <ChatHistoryToggle
                  isOpen={desktopSidebarOpen}
                  savedCount={savedConversationCount}
                  onToggle={() => setDesktopSidebarOpen((prev) => !prev)}
                  className="hidden lg:inline-flex"
                />
                <ChatHistoryToggle
                  isOpen={mobileHistoryOpen}
                  savedCount={savedConversationCount}
                  onToggle={() => setMobileHistoryOpen((prev) => !prev)}
                  className="lg:hidden inline-flex"
                />

                <div className="relative shrink-0">
                  <div
                    aria-hidden="true"
                    className={`absolute -inset-1 rounded-full bg-gradient-to-br from-[#FCD34D]/55 via-[#D96B43]/35 to-[#15803D]/35 blur-md transition-opacity duration-300 ${
                      isStreamingActiveConversation
                        ? 'opacity-100 animate-pulse'
                        : 'opacity-55'
                    }`}
                  />
                  <LiquidGlassIcon
                    icon={Bot}
                    tone="coral"
                    size="md"
                    shape="circle"
                    interactive
                    className="relative"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base sm:text-lg font-bold text-[#1C1917] truncate">
                    {activeConversation?.title || 'AI Financial Coach'}
                  </h3>
                  <p className="text-xs text-[#6B6257] truncate">
                    Local Financial Coach · Verified ledger math · English, Hindi &amp; Hinglish
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleNewChat}
                  className={`${
                    desktopSidebarOpen ? 'lg:hidden ' : ''
                  }min-h-[38px] pl-2.5 pr-3 py-1.5 rounded-full glass-btn-primary text-xs font-semibold flex items-center gap-1 whitespace-nowrap`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Chat</span>
                </button>

                <button
                  type="button"
                  disabled={messages.length === 0 || isStreaming}
                  onClick={() => setConfirmClearCurrentOpen(true)}
                  className="min-h-[38px] pl-2.5 pr-3.5 py-1.5 rounded-full glass-btn-secondary disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <LiquidGlassIcon icon={Trash2} tone="rose" size="2xs" shape="circle" />
                  <span>Clear Chat</span>
                </button>
              </div>
            </div>

            {/* Verified Ledger Context Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <InnerGlassCard className="px-3.5 py-2.5">
                <p className="text-[11px] text-[#6B6257]">Current Balance</p>
                <p
                  className={`mt-0.5 font-mono-num text-sm font-bold ${
                    totals.currentBalance < 0 ? 'text-[#B91C1C]' : 'text-[#1C1917]'
                  }`}
                >
                  {formatAmount(totals.currentBalance)}
                </p>
              </InnerGlassCard>
              <InnerGlassCard className="px-3.5 py-2.5">
                <p className="text-[11px] text-[#6B6257]">This Month Spent</p>
                <p className="mt-0.5 font-mono-num text-sm font-bold text-[#1C1917]">
                  {formatAmount(analytics.monthlySummary.expenses)}
                </p>
              </InnerGlassCard>
              <InnerGlassCard className="px-3.5 py-2.5">
                <p className="text-[11px] text-[#6B6257]">Budget Remaining</p>
                <p
                  className={`mt-0.5 font-mono-num text-sm font-bold ${
                    budgetSummary.status === 'unset'
                      ? 'text-[#6B6257]'
                      : budgetSummary.remainingBudget < 0
                        ? 'text-[#B91C1C]'
                        : 'text-[#15803D]'
                  }`}
                >
                  {budgetSummary.status === 'unset'
                    ? 'Not set'
                    : formatAmount(budgetSummary.remainingBudget)}
                </p>
              </InnerGlassCard>
              <InnerGlassCard className="px-3.5 py-2.5">
                <p className="text-[11px] text-[#6B6257]">Available to Allocate</p>
                <p className="mt-0.5 font-mono-num text-sm font-bold text-[#15803D]">
                  {formatAmount(totals.availableToAllocate)}
                </p>
              </InnerGlassCard>
            </div>

            {/* Conversation Thread */}
            <InnerGlassCard className="p-3.5 sm:p-4">
              <div className="max-h-[420px] min-h-[250px] overflow-y-auto space-y-3.5 pr-1">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeConversation?.id ?? 'default'}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{
                      duration: prefersReducedMotion() ? 0 : 0.18,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="space-y-3.5"
                  >
                    {messages.length === 0 && !isStreamingActiveConversation ? (
                      <div className="py-5 px-2 space-y-4">
                        <div className="flex items-start gap-3">
                          <LiquidGlassIcon icon={Bot} tone="coral" size="sm" shape="circle" />
                          <InnerGlassCard className="p-3.5 sm:p-4 max-w-2xl rounded-2xl rounded-tl-md space-y-2">
                            <p className="text-xs sm:text-sm font-semibold text-[#1C1917]">
                              Hi! I&apos;m your MoneyWise AI Coach.
                            </p>
                            <p className="text-xs sm:text-sm leading-relaxed text-[#4A433C]">
                              {verifiedSnapshot.dataFlags.hasTransactions
                                ? `I have your verified ledger ready (${verifiedSnapshot.totals.transactionCount} transactions, balance ${verifiedSnapshot.totals.currentBalanceFormatted}). Ask anything about your spending, monthly comparison, budget, or savings goals.`
                                : 'Your ledger has no transactions yet. Ask me how to get started, or log your first income or expense so I can analyze real numbers with you.'}
                            </p>
                          </InnerGlassCard>
                        </div>

                        <div>
                          <p className="text-[11px] font-medium text-[#6B6257] mb-2">
                            Suggested questions
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {SUGGESTED_PROMPTS.map((prompt) => (
                              <button
                                key={prompt}
                                type="button"
                                onClick={() => void sendPrompt(prompt)}
                                className="px-3.5 py-2 rounded-full glass-btn-secondary text-xs font-medium text-left"
                              >
                                {prompt}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {messages.map((msg, msgIndex) => {
                          if (msg.role === 'user') {
                            return (
                              <div key={msg.id} className="flex justify-end">
                                <div className="max-w-[85%] sm:max-w-[75%] space-y-1">
                                  <div className="glass-pill-active px-4 py-2.5 rounded-2xl rounded-br-md text-xs sm:text-sm leading-relaxed">
                                    {msg.content}
                                  </div>
                                  <p className="text-[10px] text-[#6B6257] text-right pr-1">
                                    {formatMessageTime(msg.createdAt)}
                                  </p>
                                </div>
                              </div>
                            );
                          }

                          if (msg.error) {
                            let retryTarget = msg.retryPrompt;
                            if (!retryTarget) {
                              for (let i = msgIndex - 1; i >= 0; i -= 1) {
                                if (messages[i].role === 'user' && messages[i].content.trim()) {
                                  retryTarget = messages[i].content;
                                  break;
                                }
                              }
                            }
                            return (
                              <div key={msg.id} className="flex items-start gap-2.5 sm:gap-3">
                                <LiquidGlassIcon
                                  icon={AlertTriangle}
                                  tone="rose"
                                  size="sm"
                                  shape="circle"
                                />
                                <InnerGlassCard
                                  tone="rose"
                                  className="max-w-[88%] sm:max-w-[78%] p-3.5 rounded-2xl rounded-tl-md space-y-2.5"
                                >
                                  <p className="text-xs sm:text-sm font-medium text-[#991B1B]">
                                    {msg.error}
                                  </p>
                                  {retryTarget && activeConversation && (
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={isStreaming}
                                        onClick={() =>
                                          void retryFailedMessage(
                                            activeConversation.id,
                                            msg.id,
                                            retryTarget
                                          )
                                        }
                                        className="min-h-[36px] px-3 py-1.5 rounded-full glass-btn-secondary disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1.5"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span>Retry Question</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isStreaming}
                                        onClick={() =>
                                          handleUseLocalFallback(
                                            activeConversation.id,
                                            msg.id,
                                            retryTarget
                                          )
                                        }
                                        className="min-h-[36px] px-3 py-1.5 rounded-full glass-btn-secondary disabled:opacity-45 text-xs font-semibold inline-flex items-center gap-1.5"
                                      >
                                        <Lightbulb className="w-3.5 h-3.5" />
                                        <span>Use Local Ledger Answer</span>
                                      </button>
                                    </div>
                                  )}
                                </InnerGlassCard>
                              </div>
                            );
                          }

                          return (
                            <div key={msg.id} className="flex items-start gap-2.5 sm:gap-3">
                              <LiquidGlassIcon icon={Bot} tone="coral" size="sm" shape="circle" />
                              <div className="max-w-[88%] sm:max-w-[80%] space-y-1">
                                <InnerGlassCard className="p-3.5 sm:p-4 rounded-2xl rounded-tl-md">
                                  <CoachMessageContent content={msg.content} />
                                </InnerGlassCard>
                                <p className="text-[10px] text-[#6B6257] pl-1">
                                  {formatMessageTime(msg.createdAt)}
                                </p>
                              </div>
                            </div>
                          );
                        })}

                        {isStreamingActiveConversation && (
                          <div className="flex items-start gap-2.5 sm:gap-3" aria-live="polite">
                            <LiquidGlassIcon
                              icon={Bot}
                              tone="coral"
                              size="sm"
                              shape="circle"
                              className="animate-pulse"
                            />
                            <InnerGlassCard className="max-w-[88%] sm:max-w-[80%] p-3.5 sm:p-4 rounded-2xl rounded-tl-md">
                              {streamingState?.text ? (
                                <CoachMessageContent content={streamingState.text} />
                              ) : (
                                <div
                                  className="flex items-center gap-1.5 py-1"
                                  aria-label="AI Coach is typing"
                                >
                                  <span className="w-2 h-2 rounded-full bg-[#D96B43]/80 animate-bounce [animation-delay:0ms]" />
                                  <span className="w-2 h-2 rounded-full bg-[#D96B43]/70 animate-bounce [animation-delay:140ms]" />
                                  <span className="w-2 h-2 rounded-full bg-[#D96B43]/60 animate-bounce [animation-delay:280ms]" />
                                  <span className="ml-1.5 text-xs text-[#6B6257]">
                                    Reviewing your verified numbers...
                                  </span>
                                </div>
                              )}
                            </InnerGlassCard>
                          </div>
                        )}
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
                <div ref={messagesEndRef} />
              </div>
            </InnerGlassCard>

            {/* Quick Action Chips */}
            {messages.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {SUGGESTED_PROMPTS.slice(0, 5).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isStreaming}
                    onClick={() => void sendPrompt(prompt)}
                    className="px-3 py-1.5 rounded-full glass-btn-secondary disabled:opacity-45 text-[11px] font-medium whitespace-nowrap shrink-0"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Chat Input Composer */}
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                maxLength={2000}
                disabled={isStreaming}
                aria-label="Ask AI Financial Coach"
                placeholder="Ask in English, Hindi, or Hinglish (e.g., How much did I spend this month?)"
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full glass-input text-xs sm:text-sm"
              />
              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  className="min-h-[44px] px-5 py-2.5 rounded-full glass-btn-secondary text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="min-h-[44px] pl-3 pr-5 py-2.5 rounded-full glass-btn-primary disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <LiquidGlassIcon icon={Send} tone="sage" size="2xs" shape="circle" />
                  <span>Ask Coach</span>
                </button>
              )}
            </form>
          </div>
        </div>
      </OuterGlassCard>

      {/* Local Rule-Based Coaching Recommendations */}
      <section aria-label="Coaching recommendations">
        <h3 className="font-display text-base font-bold text-[#1C1917] mb-3.5">
          Local Rule-Based Recommendations
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {coachTips.map((tip) => {
            const Icon =
              tip.tone === 'positive'
                ? CheckCircle2
                : tip.tone === 'caution'
                  ? AlertTriangle
                  : Lightbulb;
            const tone: LiquidGlassIconTone =
              tip.tone === 'positive'
                ? 'sage'
                : tip.tone === 'caution'
                  ? 'champagne'
                  : 'ivory';

            return (
              <OuterGlassCard
                key={tip.id}
                as="article"
                interactive
                className="p-5 flex items-start gap-3.5"
              >
                <LiquidGlassIcon icon={Icon} tone={tone} size="md" shape="circle" interactive />
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm sm:text-base font-bold text-[#1C1917]">{tip.title}</h4>
                  <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#5C5349]">
                    {tip.message}
                  </p>
                  <InnerGlassCard tone="sage" className="mt-3 px-3 py-2">
                    <p className="text-xs font-semibold text-[#15803D]">
                      Next step: {tip.actionHint}
                    </p>
                  </InnerGlassCard>
                </div>
              </OuterGlassCard>
            );
          })}
        </div>
      </section>

      {/* Smart Financial Alerts */}
      <section aria-label="Smart financial alerts">
        <div className="flex items-center gap-2.5 mb-3.5">
          <LiquidGlassIcon icon={Bell} tone="coral" size="sm" shape="circle" />
          <h3 className="font-display text-base font-bold text-[#1C1917]">
            Smart Financial Alerts
          </h3>
        </div>

        <OuterGlassCard className="p-3.5 sm:p-4 space-y-2.5">
          {alerts.map((alert) => {
            const Icon =
              alert.severity === 'danger' || alert.severity === 'warning'
                ? AlertTriangle
                : alert.severity === 'success'
                  ? CheckCircle2
                  : Info;
            const tone: LiquidGlassIconTone =
              alert.severity === 'danger'
                ? 'rose'
                : alert.severity === 'warning'
                  ? 'champagne'
                  : alert.severity === 'success'
                    ? 'sage'
                    : 'mist';
            const innerTone =
              alert.severity === 'danger'
                ? 'rose'
                : alert.severity === 'warning'
                  ? 'champagne'
                  : alert.severity === 'success'
                    ? 'sage'
                    : 'default';

            const labelText =
              alert.severity === 'danger'
                ? 'Action Needed'
                : alert.severity === 'warning'
                  ? 'Warning'
                  : alert.severity === 'success'
                    ? 'Milestone'
                    : 'Insight';

            return (
              <InnerGlassCard
                key={alert.id}
                interactive
                tone={innerTone}
                className="p-4 flex items-start gap-3.5"
              >
                <LiquidGlassIcon icon={Icon} tone={tone} size="sm" shape="circle" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#1C1917]">{alert.title}</h4>
                    <span className="text-xs font-medium text-[#6B6257]">{labelText}</span>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-[#5C5349]">{alert.message}</p>
                </div>
              </InnerGlassCard>
            );
          })}
        </OuterGlassCard>
      </section>

      {/* Delete Individual Conversation Confirmation */}
      <ConfirmModal
        open={pendingDeleteConv !== null}
        title="Delete Conversation?"
        description={
          pendingDeleteConv
            ? `Permanently delete "${pendingDeleteConv.title}"? Other conversations and your financial records will remain untouched.`
            : ''
        }
        confirmLabel="Delete Chat"
        tone="danger"
        onConfirm={handleConfirmDeleteConversation}
        onCancel={() => setPendingDeleteConv(null)}
      />

      {/* Clear Current Conversation Confirmation */}
      <ConfirmModal
        open={confirmClearCurrentOpen}
        title="Clear Current Chat?"
        description="This removes only the messages in the active conversation. Your saved history and financial records will remain unchanged."
        confirmLabel="Clear Chat"
        tone="warning"
        onConfirm={handleClearCurrentConversation}
        onCancel={() => setConfirmClearCurrentOpen(false)}
      />

      {/* Clear All Chat History Confirmation */}
      <ConfirmModal
        open={confirmClearAllOpen}
        title="Clear All AI Coach History?"
        description="This permanently removes all saved AI Coach conversations from this browser. Your transactions, savings goals, budgets, and settings will remain completely untouched."
        confirmLabel="Clear All History"
        tone="danger"
        onConfirm={handleClearAllHistory}
        onCancel={() => setConfirmClearAllOpen(false)}
      />
    </div>
  );
}
