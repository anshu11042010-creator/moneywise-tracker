import { ArrowLeftRight, ChevronDown, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
} from '../types/finance';
import { getTodayLocalDate, isValidLocalDate } from '../utils/date';
import { LiquidGlassIcon } from './LiquidGlassIcon';

interface TransactionModalProps {
  open: boolean;
  editingTransaction: Transaction | null;
  defaultType?: TransactionType;
  onClose: () => void;
}

export function TransactionModal({
  open,
  editingTransaction,
  defaultType = 'expense',
  onClose,
}: TransactionModalProps) {
  const { addTransaction, updateTransaction } = useFinance();

  const [type, setType] = useState<TransactionType>(defaultType);
  const [category, setCategory] = useState<TransactionCategory>('Food');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(getTodayLocalDate());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setCategory(editingTransaction.category);
      setAmountText(String(editingTransaction.amount));
      setDate(editingTransaction.date);
      setNote(editingTransaction.note);
    } else {
      setType(defaultType);
      setCategory(defaultType === 'income' ? 'Pocket Money' : 'Food');
      setAmountText('');
      setDate(getTodayLocalDate());
      setNote('');
    }
    setError(null);
  }, [open, editingTransaction, defaultType]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const { shouldRender, isLeaving } = useAnimatedPresence(open, 180);

  if (!shouldRender) return null;

  const availableCategories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    const list: readonly string[] =
      nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.includes(category)) {
      setCategory(nextType === 'income' ? 'Pocket Money' : 'Food');
    }
    setError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedAmount = amountText.trim();
    if (!trimmedAmount) {
      setError('Please enter a transaction amount.');
      return;
    }
    const parsedAmount = Number(trimmedAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Amount must be a valid number greater than zero.');
      return;
    }
    if (!date || !isValidLocalDate(date)) {
      setError('Please select a valid date.');
      return;
    }
    if (!category) {
      setError('Please choose a category.');
      return;
    }

    const payload = {
      date,
      type,
      category,
      amount: parsedAmount,
      note,
    };

    const res = editingTransaction
      ? updateTransaction(editingTransaction.id, payload)
      : addTransaction(payload);

    if (!res.ok) {
      setError(res.error ?? 'Could not save transaction.');
      return;
    }
    onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2A2118]/35 backdrop-blur-sm p-0 sm:p-4 ${
        isLeaving ? 'animate-backdrop-exit' : 'animate-backdrop-enter'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-lg rounded-t-3xl sm:rounded-[26px] glass-modal p-6 max-h-[92vh] overflow-y-auto ${
          isLeaving ? 'animate-modal-exit' : 'animate-modal-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#C8B9A6] sm:hidden" />

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LiquidGlassIcon
              icon={ArrowLeftRight}
              tone={type === 'income' ? 'sage' : 'coral'}
              size="sm"
              shape="circle"
            />
            <h2 id="tx-modal-title" className="text-xl font-bold text-[#1C1917]">
              {editingTransaction ? 'Edit Transaction' : 'New Transaction'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction modal"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/40"
          >
            <LiquidGlassIcon icon={X} tone="ivory" size="sm" shape="circle" interactive />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-medium text-[#6B6257] mb-2">
              Transaction Type
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl glass-subsurface">
              <button
                type="button"
                onClick={() => handleTypeChange('expense')}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all duration-150 whitespace-nowrap ${
                  type === 'expense'
                    ? 'inner-glass-rose text-[#B91C1C]'
                    : 'border border-transparent text-[#6B6257] hover:text-[#1C1917] hover:bg-white/30'
                }`}
              >
                Money Out
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange('income')}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all duration-150 whitespace-nowrap ${
                  type === 'income'
                    ? 'inner-glass-sage text-[#15803D]'
                    : 'border border-transparent text-[#6B6257] hover:text-[#1C1917] hover:bg-white/30'
                }`}
              >
                Money In
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="tx-amount"
                className="block text-xs font-medium text-[#6B6257] mb-1.5"
              >
                Amount (INR ₹)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-sm text-[#6B6257]">
                  ₹
                </span>
                <input
                  id="tx-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  placeholder="0"
                  value={amountText}
                  onChange={(e) => {
                    setAmountText(e.target.value);
                    if (error) setError(null);
                  }}
                  className="w-full min-h-[44px] pl-8 pr-3.5 py-2.5 rounded-xl glass-input font-mono-num text-base"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-medium text-[#6B6257] mb-1.5"
              >
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl glass-input text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-category"
              className="block text-xs font-medium text-[#6B6257] mb-1.5"
            >
              Category
            </label>
            <div className="relative">
              <select
                id="tx-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value as TransactionCategory);
                  if (error) setError(null);
                }}
                className="w-full min-h-[44px] appearance-none pl-3.5 pr-11 py-2.5 rounded-xl glass-input text-sm"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat} className="bg-[#FAF6EF] text-[#1C1917]">
                    {cat}
                  </option>
                ))}
              </select>
              <LiquidGlassIcon
                icon={ChevronDown}
                tone="ivory"
                size="2xs"
                shape="circle"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-note"
              className="block text-xs font-medium text-[#6B6257] mb-1.5"
            >
              Note (optional)
            </label>
            <input
              id="tx-note"
              type="text"
              maxLength={120}
              placeholder="e.g., Campus canteen lunch, monthly allowance"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl glass-input text-sm"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-sm font-medium text-[#B91C1C] bg-[#FEE2E2]/55 backdrop-blur-md border border-white/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] rounded-xl px-3.5 py-2.5"
            >
              {error}
            </p>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-full glass-btn-secondary text-sm font-medium whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2 rounded-full glass-btn-primary text-sm whitespace-nowrap"
            >
              {editingTransaction ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
