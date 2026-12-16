import { AlertTriangle, X } from 'lucide-react';
import { useEffect } from 'react';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import { LiquidGlassIcon } from './LiquidGlassIcon';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  const { shouldRender, isLeaving } = useAnimatedPresence(open, 180);

  if (!shouldRender) return null;

  const confirmBtnClass =
    tone === 'danger'
      ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white border border-[#991B1B] shadow-[0_6px_18px_rgba(185,28,28,0.22)]'
      : 'bg-[#D97706] hover:bg-[#B45309] text-white border border-[#B45309] shadow-[0_6px_18px_rgba(217,119,6,0.22)]';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2A2118]/35 backdrop-blur-sm p-0 sm:p-4 ${
        isLeaving ? 'animate-backdrop-exit' : 'animate-backdrop-enter'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onCancel}
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-[26px] glass-modal p-6 ${
          isLeaving ? 'animate-modal-exit' : 'animate-modal-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <LiquidGlassIcon
              icon={AlertTriangle}
              tone={tone === 'danger' ? 'rose' : 'champagne'}
              size="md"
              shape="circle"
              interactive
            />
            <h2 id="confirm-modal-title" className="text-lg font-semibold text-[#1C1917]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/40"
          >
            <LiquidGlassIcon icon={X} tone="ivory" size="sm" shape="circle" interactive />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#6B6257]">{description}</p>

        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-5 py-2 rounded-full glass-btn-secondary text-sm font-medium whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] px-6 py-2 rounded-full text-sm font-semibold active:scale-[0.98] transition-all duration-150 whitespace-nowrap ${confirmBtnClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
