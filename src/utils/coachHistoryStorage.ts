import { formatShortDate, getTodayLocalDate, daysBetweenLocalDates, toLocalDateString } from './date';

export const COACH_HISTORY_STORAGE_KEY = 'moneywise_coach_conversations_v2';
export const LEGACY_COACH_CHAT_STORAGE_KEY = 'moneywise_coach_chat_v1';

export type CoachDeliveryStatus = 'sent' | 'streaming' | 'delivered' | 'failed';

export interface CoachMessageRecord {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  status: CoachDeliveryStatus;
  error?: string;
  retryPrompt?: string;
}

export interface CoachConversation {
  id: string;
  title: string;
  isCustomTitle?: boolean;
  createdAt: string;
  updatedAt: string;
  messages: CoachMessageRecord[];
}

export interface CoachHistoryStore {
  version: 2;
  activeConversationId: string | null;
  conversations: CoachConversation[];
}

export interface StorageLikeMinimal {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export type ConversationGroupLabel = 'Today' | 'Yesterday' | 'Previous 7 Days' | 'Older';

export interface ConversationGroup {
  label: ConversationGroupLabel;
  items: CoachConversation[];
}

export const DEFAULT_CHAT_TITLE = 'New Chat';
const MAX_CONVERSATIONS = 100;
const MAX_MESSAGES_PER_CONVERSATION = 200;

function getSafeStorage(): StorageLikeMinimal | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      return globalThis.localStorage ?? null;
    }
    return null;
  } catch {
    return null;
  }
}

export function createCoachId(prefix: 'conv' | 'msg'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

export function deriveChatTitleFromMessage(prompt: string): string {
  const normalized = prompt.replace(/\s+/g, ' ').trim();
  if (!normalized) return DEFAULT_CHAT_TITLE;
  if (normalized.length <= 44) return normalized;
  const clipped = normalized.slice(0, 44);
  const lastSpace = clipped.lastIndexOf(' ');
  const base = lastSpace >= 22 ? clipped.slice(0, lastSpace) : clipped;
  return `${base.trim()}…`;
}

export function createNewConversation(nowIso: string = new Date().toISOString()): CoachConversation {
  return {
    id: createCoachId('conv'),
    title: DEFAULT_CHAT_TITLE,
    isCustomTitle: false,
    createdAt: nowIso,
    updatedAt: nowIso,
    messages: [],
  };
}

export function sanitizeMessageRecord(
  raw: unknown,
  fallbackConversationId: string
): CoachMessageRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const msg = raw as Partial<CoachMessageRecord>;
  if (typeof msg.id !== 'string' || !msg.id.trim()) return null;
  if (msg.role !== 'user' && msg.role !== 'assistant') return null;
  if (typeof msg.content !== 'string') return null;

  const hasError = typeof msg.error === 'string' && msg.error.trim().length > 0;
  if (!msg.content.trim() && !hasError) return null;

  const status: CoachDeliveryStatus =
    msg.status === 'sent' ||
    msg.status === 'streaming' ||
    msg.status === 'delivered' ||
    msg.status === 'failed'
      ? msg.status === 'streaming'
        ? hasError
          ? 'failed'
          : 'delivered'
        : msg.status
      : hasError
        ? 'failed'
        : msg.role === 'user'
          ? 'sent'
          : 'delivered';

  return {
    id: msg.id.trim(),
    conversationId:
      typeof msg.conversationId === 'string' && msg.conversationId.trim()
        ? msg.conversationId.trim()
        : fallbackConversationId,
    role: msg.role,
    content: msg.content,
    createdAt: isValidIsoTimestamp(msg.createdAt)
      ? msg.createdAt
      : new Date().toISOString(),
    status,
    ...(hasError ? { error: msg.error!.trim() } : {}),
    ...(typeof msg.retryPrompt === 'string' && msg.retryPrompt.trim()
      ? { retryPrompt: msg.retryPrompt.trim().slice(0, 2000) }
      : {}),
  };
}

export function sanitizeConversations(raw: unknown): CoachConversation[] {
  if (!Array.isArray(raw)) return [];
  const seenConvIds = new Set<string>();
  const cleaned: CoachConversation[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const conv = item as Partial<CoachConversation>;
    if (typeof conv.id !== 'string' || !conv.id.trim()) continue;
    const id = conv.id.trim();
    if (seenConvIds.has(id)) continue;
    seenConvIds.add(id);

    const seenMsgIds = new Set<string>();
    const messages: CoachMessageRecord[] = [];
    if (Array.isArray(conv.messages)) {
      for (const rawMsg of conv.messages) {
        const sanitized = sanitizeMessageRecord(rawMsg, id);
        if (!sanitized) continue;
        if (seenMsgIds.has(sanitized.id)) continue;
        seenMsgIds.add(sanitized.id);
        messages.push(sanitized);
      }
    }

    messages.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    const trimmedMessages = messages.slice(-MAX_MESSAGES_PER_CONVERSATION);

    const createdAt = isValidIsoTimestamp(conv.createdAt)
      ? conv.createdAt
      : trimmedMessages[0]?.createdAt ?? new Date().toISOString();
    const updatedAt = isValidIsoTimestamp(conv.updatedAt)
      ? conv.updatedAt
      : trimmedMessages[trimmedMessages.length - 1]?.createdAt ?? createdAt;

    const rawTitle = typeof conv.title === 'string' ? conv.title.trim() : '';
    const firstUserMsg = trimmedMessages.find((m) => m.role === 'user' && m.content.trim());
    const title = rawTitle
      ? rawTitle.slice(0, 80)
      : firstUserMsg
        ? deriveChatTitleFromMessage(firstUserMsg.content)
        : DEFAULT_CHAT_TITLE;

    cleaned.push({
      id,
      title,
      isCustomTitle: Boolean(conv.isCustomTitle) || (Boolean(rawTitle) && rawTitle !== DEFAULT_CHAT_TITLE),
      createdAt,
      updatedAt,
      messages: trimmedMessages,
    });
  }

  return sortConversationsNewestFirst(cleaned).slice(0, MAX_CONVERSATIONS);
}

export function sortConversationsNewestFirst(
  conversations: CoachConversation[]
): CoachConversation[] {
  return [...conversations].sort((a, b) => {
    const diff = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    if (diff !== 0) return diff;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

export function sanitizeCoachHistoryStore(raw: unknown): CoachHistoryStore {
  if (!raw || typeof raw !== 'object') {
    return { version: 2, activeConversationId: null, conversations: [] };
  }
  const obj = raw as Partial<CoachHistoryStore>;
  const conversations = sanitizeConversations(obj.conversations);
  const activeId =
    typeof obj.activeConversationId === 'string' &&
    conversations.some((c) => c.id === obj.activeConversationId)
      ? obj.activeConversationId
      : conversations[0]?.id ?? null;

  return {
    version: 2,
    activeConversationId: activeId,
    conversations,
  };
}

export function loadCoachHistoryStore(
  storage: StorageLikeMinimal | null = getSafeStorage()
): { store: CoachHistoryStore; warning: string | null } {
  if (!storage) {
    const fallbackConv = createNewConversation();
    return {
      store: {
        version: 2,
        activeConversationId: fallbackConv.id,
        conversations: [fallbackConv],
      },
      warning: 'Browser local storage is unavailable. Chat history will remain for this session only.',
    };
  }

  try {
    const rawV2 = storage.getItem(COACH_HISTORY_STORAGE_KEY);
    if (rawV2 !== null) {
      try {
        const parsed = JSON.parse(rawV2);
        const sanitized = sanitizeCoachHistoryStore(parsed);
        if (sanitized.conversations.length === 0) {
          const fresh = createNewConversation();
          return {
            store: {
              version: 2,
              activeConversationId: fresh.id,
              conversations: [fresh],
            },
            warning: null,
          };
        }
        return { store: sanitized, warning: null };
      } catch {
        // Backup corrupted raw JSON before resetting in memory
        try {
          storage.setItem(`${COACH_HISTORY_STORAGE_KEY}_corrupt_backup`, rawV2);
        } catch {
          // Best-effort backup
        }
        const fresh = createNewConversation();
        return {
          store: {
            version: 2,
            activeConversationId: fresh.id,
            conversations: [fresh],
          },
          warning:
            'Previous AI Coach history could not be parsed cleanly and was safely reset.',
        };
      }
    }

    // Migrate legacy v1 flat chat array if present
    const rawLegacy = storage.getItem(LEGACY_COACH_CHAT_STORAGE_KEY);
    if (rawLegacy !== null) {
      try {
        const legacyParsed = JSON.parse(rawLegacy);
        if (Array.isArray(legacyParsed) && legacyParsed.length > 0) {
          const convId = createCoachId('conv');
          const migratedMessages: CoachMessageRecord[] = [];
          const seenIds = new Set<string>();

          for (const item of legacyParsed) {
            const sanitized = sanitizeMessageRecord(item, convId);
            if (!sanitized || seenIds.has(sanitized.id)) continue;
            seenIds.add(sanitized.id);
            migratedMessages.push(sanitized);
          }

          if (migratedMessages.length > 0) {
            migratedMessages.sort(
              (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
            );
            const firstUser = migratedMessages.find(
              (m) => m.role === 'user' && m.content.trim()
            );
            const migratedConv: CoachConversation = {
              id: convId,
              title: firstUser
                ? deriveChatTitleFromMessage(firstUser.content)
                : 'Previous Conversation',
              isCustomTitle: false,
              createdAt: migratedMessages[0].createdAt,
              updatedAt: migratedMessages[migratedMessages.length - 1].createdAt,
              messages: migratedMessages.slice(-MAX_MESSAGES_PER_CONVERSATION),
            };
            const migratedStore: CoachHistoryStore = {
              version: 2,
              activeConversationId: migratedConv.id,
              conversations: [migratedConv],
            };
            saveCoachHistoryStore(migratedStore, storage);
            return { store: migratedStore, warning: null };
          }
        }
      } catch {
        // Ignore malformed legacy payload cleanly
      }
    }

    const fresh = createNewConversation();
    return {
      store: {
        version: 2,
        activeConversationId: fresh.id,
        conversations: [fresh],
      },
      warning: null,
    };
  } catch {
    const fresh = createNewConversation();
    return {
      store: {
        version: 2,
        activeConversationId: fresh.id,
        conversations: [fresh],
      },
      warning: 'Unable to access browser storage for AI Coach history.',
    };
  }
}

export function saveCoachHistoryStore(
  store: CoachHistoryStore,
  storage: StorageLikeMinimal | null = getSafeStorage()
): string | null {
  if (!storage) {
    return 'Browser local storage is unavailable. Chat history will remain for this session only.';
  }
  try {
    const existingRaw = storage.getItem(COACH_HISTORY_STORAGE_KEY);
    if (existingRaw !== null) {
      try {
        JSON.parse(existingRaw);
      } catch {
        try {
          storage.setItem(`${COACH_HISTORY_STORAGE_KEY}_corrupt_backup`, existingRaw);
        } catch {
          // Best-effort backup
        }
      }
    }

    const sanitized = sanitizeCoachHistoryStore(store);
    storage.setItem(COACH_HISTORY_STORAGE_KEY, JSON.stringify(sanitized));
    return null;
  } catch {
    return 'Unable to save AI Coach chat history to browser storage (quota or privacy restriction).';
  }
}

export function clearAllCoachHistoryStore(
  storage: StorageLikeMinimal | null = getSafeStorage()
): { store: CoachHistoryStore; warning: string | null } {
  const fresh = createNewConversation();
  const nextStore: CoachHistoryStore = {
    version: 2,
    activeConversationId: fresh.id,
    conversations: [fresh],
  };

  if (storage) {
    try {
      storage.setItem(LEGACY_COACH_CHAT_STORAGE_KEY, JSON.stringify([]));
    } catch {
      // Ignore legacy cleanup errors
    }
  }

  const warning = saveCoachHistoryStore(nextStore, storage);
  return { store: nextStore, warning };
}

export function appendMessageToConversation(
  store: CoachHistoryStore,
  conversationId: string,
  message: CoachMessageRecord
): CoachHistoryStore {
  const nowIso = message.createdAt || new Date().toISOString();
  const exists = store.conversations.some((c) => c.id === conversationId);
  const baseConversations = exists
    ? store.conversations
    : [
        {
          id: conversationId,
          title: DEFAULT_CHAT_TITLE,
          isCustomTitle: false,
          createdAt: nowIso,
          updatedAt: nowIso,
          messages: [],
        },
        ...store.conversations,
      ];

  const updated = baseConversations.map((conv) => {
    if (conv.id !== conversationId) return conv;
    if (conv.messages.some((m) => m.id === message.id)) {
      return conv;
    }

    const nextMessages = [...conv.messages, message].slice(-MAX_MESSAGES_PER_CONVERSATION);
    const shouldAutoTitle =
      !conv.isCustomTitle &&
      (conv.title === DEFAULT_CHAT_TITLE || !conv.title.trim()) &&
      message.role === 'user' &&
      message.content.trim().length > 0;

    return {
      ...conv,
      title: shouldAutoTitle ? deriveChatTitleFromMessage(message.content) : conv.title,
      updatedAt: nowIso,
      messages: nextMessages,
    };
  });

  return {
    version: 2,
    activeConversationId: store.activeConversationId ?? conversationId,
    conversations: sortConversationsNewestFirst(updated).slice(0, MAX_CONVERSATIONS),
  };
}

export function removeMessageFromConversation(
  store: CoachHistoryStore,
  conversationId: string,
  messageId: string
): CoachHistoryStore {
  const updated = store.conversations.map((conv) => {
    if (conv.id !== conversationId) return conv;
    return {
      ...conv,
      messages: conv.messages.filter((m) => m.id !== messageId),
    };
  });
  return {
    ...store,
    conversations: updated,
  };
}

export function renameConversationInStore(
  store: CoachHistoryStore,
  conversationId: string,
  nextTitle: string
): CoachHistoryStore {
  const cleaned = nextTitle.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!cleaned) return store;

  return {
    ...store,
    conversations: store.conversations.map((conv) =>
      conv.id === conversationId
        ? { ...conv, title: cleaned, isCustomTitle: true }
        : conv
    ),
  };
}

export function deleteConversationInStore(
  store: CoachHistoryStore,
  conversationId: string
): CoachHistoryStore {
  const remaining = store.conversations.filter((conv) => conv.id !== conversationId);
  if (remaining.length === 0) {
    const fresh = createNewConversation();
    return {
      version: 2,
      activeConversationId: fresh.id,
      conversations: [fresh],
    };
  }
  const nextActive =
    store.activeConversationId === conversationId
      ? remaining[0].id
      : store.activeConversationId;
  return {
    version: 2,
    activeConversationId: nextActive,
    conversations: remaining,
  };
}

export function startNewConversationInStore(store: CoachHistoryStore): CoachHistoryStore {
  const active = store.conversations.find((c) => c.id === store.activeConversationId);
  if (active && active.messages.length === 0 && !active.isCustomTitle) {
    return store;
  }
  const existingEmptyDraft = store.conversations.find(
    (c) => c.messages.length === 0 && !c.isCustomTitle && c.title === DEFAULT_CHAT_TITLE
  );
  if (existingEmptyDraft) {
    return {
      ...store,
      activeConversationId: existingEmptyDraft.id,
    };
  }
  const fresh = createNewConversation();
  return {
    version: 2,
    activeConversationId: fresh.id,
    conversations: [fresh, ...store.conversations].slice(0, MAX_CONVERSATIONS),
  };
}

export function filterConversationsByQuery(
  conversations: CoachConversation[],
  query: string
): CoachConversation[] {
  const q = query.trim().toLowerCase();
  if (!q) return conversations;
  return conversations.filter((conv) => {
    if (conv.title.toLowerCase().includes(q)) return true;
    return conv.messages.some((m) => m.content.toLowerCase().includes(q));
  });
}

export function getConversationGroupLabel(
  updatedAtIso: string,
  todayStr: string = getTodayLocalDate()
): ConversationGroupLabel {
  const parsed = new Date(updatedAtIso);
  if (Number.isNaN(parsed.getTime())) return 'Older';
  const itemDateStr = toLocalDateString(parsed);
  const diffDays = daysBetweenLocalDates(itemDateStr, todayStr);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays <= 7) return 'Previous 7 Days';
  return 'Older';
}

export function groupConversationsByDate(
  conversations: CoachConversation[],
  todayStr: string = getTodayLocalDate()
): ConversationGroup[] {
  const buckets: Record<ConversationGroupLabel, CoachConversation[]> = {
    Today: [],
    Yesterday: [],
    'Previous 7 Days': [],
    Older: [],
  };

  for (const conv of sortConversationsNewestFirst(conversations)) {
    const label = getConversationGroupLabel(conv.updatedAt, todayStr);
    buckets[label].push(conv);
  }

  const order: ConversationGroupLabel[] = ['Today', 'Yesterday', 'Previous 7 Days', 'Older'];
  return order
    .filter((label) => buckets[label].length > 0)
    .map((label) => ({ label, items: buckets[label] }));
}

export function getLastMessagePreview(conversation: CoachConversation): string {
  const last = conversation.messages[conversation.messages.length - 1];
  if (!last) return 'No messages yet';
  if (last.error && !last.content.trim()) return last.error;
  return last.content.replace(/[*#_`>-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Message';
}

export function formatConversationTimestamp(
  iso: string,
  todayStr: string = getTodayLocalDate()
): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const dateStr = toLocalDateString(dt);
  const diff = daysBetweenLocalDates(dateStr, todayStr);
  const timePart = dt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (diff <= 0) return timePart;
  if (diff === 1) return `Yesterday, ${timePart}`;
  return `${formatShortDate(dateStr)}, ${timePart}`;
}
