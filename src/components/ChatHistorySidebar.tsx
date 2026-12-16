import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import type { CoachConversation } from '../utils/coachHistoryStorage';
import { CoachHistoryPanel } from './CoachHistoryPanel';
import { LiquidGlassIcon } from './LiquidGlassIcon';

interface ChatHistorySidebarProps {
  desktopOpen: boolean;
  mobileOpen: boolean;
  conversations: CoachConversation[];
  activeConversationId: string | null;
  todayStr: string;
  disabled?: boolean;
  reducedMotion?: boolean;
  onCloseMobile: () => void;
  onSelectConversation: (conversationId: string) => void;
  onNewChat: () => void;
  onRenameConversation: (conversationId: string, nextTitle: string) => void;
  onRequestDeleteConversation: (conversation: CoachConversation) => void;
  onRequestClearAll: () => void;
}

const SIDEBAR_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];
const DESKTOP_SIDEBAR_WIDTH = 278;

export function ChatHistorySidebar({
  desktopOpen,
  mobileOpen,
  conversations,
  activeConversationId,
  todayStr,
  disabled = false,
  reducedMotion = false,
  onCloseMobile,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onRequestDeleteConversation,
  onRequestClearAll,
}: ChatHistorySidebarProps) {
  useEffect(() => {
    if (!mobileOpen || typeof document === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseMobile();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const duration = reducedMotion ? 0 : 0.25;

  const panelProps = {
    conversations,
    activeConversationId,
    todayStr,
    disabled,
    onSelectConversation,
    onNewChat,
    onRenameConversation,
    onRequestDeleteConversation,
    onRequestClearAll,
  };

  return (
    <>
      {/* Desktop Collapsible Liquid Glass Sidebar */}
      <AnimatePresence initial={false}>
        {desktopOpen && (
          <motion.aside
            key="desktop-chat-history-sidebar"
            aria-label="Conversation history sidebar"
            initial={{
              width: 0,
              opacity: 0,
              marginRight: 0,
            }}
            animate={{
              width: DESKTOP_SIDEBAR_WIDTH,
              opacity: 1,
              marginRight: 16,
            }}
            exit={{
              width: 0,
              opacity: 0,
              marginRight: 0,
            }}
            transition={{
              duration,
              ease: SIDEBAR_EASE,
            }}
            className="hidden lg:block shrink-0 overflow-hidden"
          >
            <motion.div
              initial={{ x: -16 }}
              animate={{ x: 0 }}
              exit={{ x: -16 }}
              transition={{
                duration,
                ease: SIDEBAR_EASE,
              }}
              className="w-[278px] h-full"
            >
              <CoachHistoryPanel {...panelProps} />
            </motion.div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile Left Slide-In Liquid Glass Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile-chat-history-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration, ease: SIDEBAR_EASE }}
            className="lg:hidden fixed inset-0 z-50 flex justify-start bg-[#2A2118]/32 backdrop-blur-sm overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Conversation history"
            onClick={onCloseMobile}
          >
            <motion.aside
              initial={{ x: '-100%', opacity: 0.75 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0.75 }}
              transition={{ duration, ease: SIDEBAR_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="relative h-full w-[min(86vw,320px)] max-w-full flex flex-col p-3.5 sm:p-4 rounded-r-[26px] bg-[#EFE6D8]/78 backdrop-blur-2xl border-r border-white/75 shadow-[18px_0_46px_rgba(36,24,14,0.2)]"
            >
              <div className="flex items-center justify-between gap-3 mb-3 px-0.5">
                <h3 className="font-display text-base font-bold text-[#1C1917]">
                  Coach Conversations
                </h3>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close history panel"
                  className="min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center"
                >
                  <LiquidGlassIcon icon={X} tone="ivory" size="sm" shape="circle" interactive />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <CoachHistoryPanel {...panelProps} />
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
