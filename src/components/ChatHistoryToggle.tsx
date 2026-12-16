import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';

interface ChatHistoryToggleProps {
  isOpen: boolean;
  savedCount?: number;
  onToggle: () => void;
  className?: string;
}

export function ChatHistoryToggle({
  isOpen,
  savedCount = 0,
  onToggle,
  className = '',
}: ChatHistoryToggleProps) {
  const Icon = isOpen ? PanelLeftClose : PanelLeftOpen;
  const label = isOpen ? 'Hide chat history sidebar' : 'Show chat history sidebar';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      aria-pressed={isOpen}
      aria-label={label}
      title={label}
      className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 ${
        isOpen
          ? 'glass-btn-secondary ring-1 ring-white/85 shadow-[0_6px_18px_rgba(36,24,14,0.1)]'
          : 'glass-btn-secondary opacity-90 hover:opacity-100'
      } ${className}`}
    >
      <Icon className="w-4 h-4 text-[#2B2622] shrink-0" />
      <span>History</span>
      {savedCount > 0 && (
        <span className="font-mono-num text-[11px] text-[#5C5349]">
          ({savedCount})
        </span>
      )}
      <span
        aria-hidden="true"
        className={`w-1.5 h-1.5 rounded-full transition-colors duration-200 ${
          isOpen
            ? 'bg-[#15803D] shadow-[0_0_6px_rgba(21,128,61,0.55)]'
            : 'bg-[#8A7E70]/45'
        }`}
      />
    </button>
  );
}
