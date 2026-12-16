import {
  Check,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  filterConversationsByQuery,
  formatConversationTimestamp,
  getLastMessagePreview,
  groupConversationsByDate,
  type CoachConversation,
} from '../utils/coachHistoryStorage';
import { InnerGlassCard } from './GlassCards';
import { LiquidGlassIcon } from './LiquidGlassIcon';

interface CoachHistoryPanelProps {
  conversations: CoachConversation[];
  activeConversationId: string | null;
  todayStr: string;
  disabled?: boolean;
  onSelectConversation: (conversationId: string) => void;
  onNewChat: () => void;
  onRenameConversation: (conversationId: string, nextTitle: string) => void;
  onRequestDeleteConversation: (conversation: CoachConversation) => void;
  onRequestClearAll: () => void;
}

export function CoachHistoryPanel({
  conversations,
  activeConversationId,
  todayStr,
  disabled = false,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onRequestDeleteConversation,
  onRequestClearAll,
}: CoachHistoryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (editingId) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [editingId]);

  useEffect(() => {
    if (!openMenuId || typeof document === 'undefined') return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        menuContainerRef.current &&
        event.target instanceof Node &&
        !menuContainerRef.current.contains(event.target)
      ) {
        setOpenMenuId(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenuId(null);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

  const visibleConversations = useMemo(() => {
    return conversations.filter(
      (c) => conversations.length > 1 || c.messages.length > 0 || Boolean(c.isCustomTitle)
    );
  }, [conversations]);

  const filtered = useMemo(
    () => filterConversationsByQuery(visibleConversations, searchQuery),
    [visibleConversations, searchQuery]
  );

  const groups = useMemo(
    () => groupConversationsByDate(filtered, todayStr),
    [filtered, todayStr]
  );

  const hasSavedHistory = visibleConversations.some(
    (c) => c.messages.length > 0 || Boolean(c.isCustomTitle)
  );

  const startEditing = (conv: CoachConversation) => {
    setOpenMenuId(null);
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const commitRename = () => {
    if (editingId && editingTitle.trim()) {
      onRenameConversation(editingId, editingTitle);
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  return (
    <InnerGlassCard className="p-3 sm:p-3.5 flex flex-col h-full min-h-[340px] lg:max-h-[610px] rounded-2xl">
      {/* Top Action Row */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/40">
        <div className="flex items-center gap-2 min-w-0">
          <LiquidGlassIcon icon={MessageSquare} tone="ivory" size="xs" shape="circle" />
          <span className="font-display text-xs sm:text-sm font-bold text-[#1C1917] truncate">
            Chat History
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpenMenuId(null);
            onNewChat();
          }}
          className="min-h-[34px] pl-2 pr-3 py-1 rounded-full glass-btn-primary text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative mt-2.5">
        <Search className="pointer-events-none w-3.5 h-3.5 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search chats..."
          aria-label="Search chat history"
          className="w-full min-h-[36px] pl-8 pr-8 py-1.5 rounded-full glass-input text-xs"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear chat search"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-[#6B6257] hover:text-[#1C1917]"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Grouped Conversations List */}
      <div className="mt-3 flex-1 overflow-y-auto overflow-x-hidden space-y-3.5 pr-0.5 pb-6 min-h-[180px]">
        {visibleConversations.length === 0 ? (
          <div className="py-8 px-3 text-center">
            <p className="text-xs font-semibold text-[#1C1917]">No saved chats yet</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6B6257]">
              Send a message to Money Coach and your conversation will save automatically here.
            </p>
          </div>
        ) : groups.length === 0 ? (
          <div className="py-8 px-3 text-center">
            <p className="text-xs font-semibold text-[#1C1917]">No matching chats</p>
            <p className="mt-1 text-[11px] text-[#6B6257]">
              Try a different keyword from a chat title or message.
            </p>
          </div>
        ) : (
          groups.map((group, groupIndex) => {
            const isLastGroup = groupIndex === groups.length - 1;
            return (
              <div key={group.label} className="space-y-1.5">
                <p className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6B6257]">
                  {group.label}
                </p>
                <div className="space-y-1.5">
                  {group.items.map((conv, itemIndex) => {
                    const isActive = conv.id === activeConversationId;
                    const isEditing = editingId === conv.id;
                    const isMenuOpen = openMenuId === conv.id;
                    const openMenuUpward =
                      isLastGroup &&
                      group.items.length > 1 &&
                      itemIndex >= group.items.length - 1;
                    const preview = getLastMessagePreview(conv);
                    const timestamp = formatConversationTimestamp(conv.updatedAt, todayStr);

                    return (
                      <InnerGlassCard
                        key={conv.id}
                        interactive={!isEditing}
                        tone={isActive ? 'champagne' : 'default'}
                        className={`group p-2.5 transition-all duration-150 ${
                          isMenuOpen ? 'z-30' : ''
                        } ${
                          isActive
                            ? 'ring-1 ring-white/85 shadow-[0_6px_18px_rgba(36,24,14,0.1)]'
                            : ''
                        }`}
                      >
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              commitRename();
                            }}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              ref={renameInputRef}
                              type="text"
                              maxLength={80}
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  e.preventDefault();
                                  cancelRename();
                                }
                              }}
                              aria-label="Rename conversation title"
                              className="flex-1 min-w-0 px-2.5 py-1 rounded-lg glass-input text-xs font-semibold"
                            />
                            <button
                              type="submit"
                              aria-label="Save conversation name"
                              className="w-7 h-7 rounded-full glass-btn-primary flex items-center justify-center shrink-0"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={cancelRename}
                              aria-label="Cancel rename"
                              className="w-7 h-7 rounded-full glass-btn-secondary flex items-center justify-center shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </form>
                        ) : (
                          <div className="flex items-start gap-1.5">
                            <button
                              type="button"
                              disabled={disabled && !isActive}
                              onClick={() => {
                                setOpenMenuId(null);
                                onSelectConversation(conv.id);
                              }}
                              className="flex-1 min-w-0 text-left focus:outline-none"
                              aria-current={isActive ? 'true' : undefined}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  aria-hidden="true"
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    isActive
                                      ? 'bg-[#15803D] shadow-[0_0_6px_rgba(21,128,61,0.55)]'
                                      : 'bg-[#8A7E70]/45'
                                  }`}
                                />
                                <span className="text-xs font-semibold text-[#1C1917] truncate">
                                  {conv.title}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-[#5C5349] truncate">
                                {preview}
                              </p>
                              <p className="mt-1 text-[10px] text-[#6B6257] font-mono-num">
                                {timestamp}
                              </p>
                            </button>

                            <div
                              ref={isMenuOpen ? menuContainerRef : undefined}
                              className="relative shrink-0"
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenMenuId((prev) =>
                                    prev === conv.id ? null : conv.id
                                  );
                                }}
                                aria-haspopup="menu"
                                aria-expanded={isMenuOpen}
                                aria-label={`Conversation options for ${conv.title}`}
                                title="Chat options"
                                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all duration-150 ${
                                  isMenuOpen
                                    ? 'bg-white/60 text-[#1C1917] shadow-sm'
                                    : 'text-[#6B6257] opacity-85 lg:opacity-70 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 hover:text-[#1C1917] hover:bg-white/45'
                                }`}
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>

                              {isMenuOpen && (
                                <div
                                  role="menu"
                                  aria-label={`Actions for ${conv.title}`}
                                  className={`absolute right-0 ${
                                    openMenuUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                  } z-40 w-36 rounded-xl glass-modal p-1 shadow-[0_12px_28px_rgba(36,24,14,0.18)]`}
                                >
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      startEditing(conv);
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-[#1C1917] hover:bg-white/55 flex items-center gap-2 transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-[#5C5349]" />
                                    <span>Rename</span>
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuId(null);
                                      onRequestDeleteConversation(conv);
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-[#B91C1C] hover:bg-[#E05252]/14 flex items-center gap-2 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Delete</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </InnerGlassCard>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Clear All History Footer */}
      {hasSavedHistory && (
        <div className="pt-2.5 mt-2 border-t border-white/40">
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setOpenMenuId(null);
              onRequestClearAll();
            }}
            className="w-full min-h-[36px] px-3 py-1.5 rounded-full glass-btn-danger disabled:opacity-45 text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear All History</span>
          </button>
        </div>
      )}
    </InnerGlassCard>
  );
}
