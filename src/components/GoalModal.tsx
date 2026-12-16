import { PiggyBank, Target, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import type { SavingsGoal } from '../types/finance';
import { getTodayLocalDate, isValidLocalDate, shiftLocalDate } from '../utils/date';
import { roundCurrency } from '../utils/financeEngine';
import { LiquidGlassIcon } from './LiquidGlassIcon';

interface GoalModalProps {
  open: boolean;
  editingGoal: SavingsGoal | null;
  onClose: () => void;
}

export function GoalModal({ open, editingGoal, onClose }: GoalModalProps) {
  const { addGoal, updateGoal } = useFinance();

  const [name, setName] = useState('');
  const [targetAmountText, setTargetAmountText] = useState('');
  const [targetDate, setTargetDate] = useState(shiftLocalDate(getTodayLocalDate(), 30));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingGoal) {
      setName(editingGoal.name);
      setTargetAmountText(String(editingGoal.targetAmount));
      setTargetDate(editingGoal.targetDate);
    } else {
      setName('');
      setTargetAmountText('');
      setTargetDate(shiftLocalDate(getTodayLocalDate(), 30));
    }
    setError(null);
  }, [open, editingGoal]);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a name for your savings goal.');
      return;
    }
    const parsedTarget = Number(targetAmountText.trim());
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setError('Target amount must be greater than zero.');
      return;
    }
    if (!targetDate || !isValidLocalDate(targetDate)) {
      setError('Please choose a valid target date.');
      return;
    }

    const res = editingGoal
      ? updateGoal(editingGoal.id, { name, targetAmount: parsedTarget, targetDate })
      : addGoal({ name, targetAmount: parsedTarget, targetDate });

    if (!res.ok) {
      setError(res.error ?? 'Could not save goal.');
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
      aria-labelledby="goal-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-[26px] glass-modal p-6 ${
          isLeaving ? 'animate-modal-exit' : 'animate-modal-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#C8B9A6] sm:hidden" />

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LiquidGlassIcon icon={Target} tone="sage" size="sm" shape="circle" />
            <h2 id="goal-modal-title" className="text-xl font-bold text-[#1C1917]">
              {editingGoal ? 'Edit Savings Goal' : 'New Savings Goal'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close goal modal"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/40"
          >
            <LiquidGlassIcon icon={X} tone="ivory" size="sm" shape="circle" interactive />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="goal-name"
              className="block text-xs font-medium text-[#6B6257] mb-1.5"
            >
              Goal Name
            </label>
            <input
              id="goal-name"
              type="text"
              maxLength={60}
              placeholder="e.g., Emergency Fund, New Cycle, Exam Prep"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl glass-input text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="goal-target"
              className="block text-xs font-medium text-[#6B6257] mb-1.5"
            >
              Target Amount (INR ₹)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-sm text-[#6B6257]">
                ₹
              </span>
              <input
                id="goal-target"
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                placeholder="2500"
                value={targetAmountText}
                onChange={(e) => {
                  setTargetAmountText(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[44px] pl-8 pr-3.5 py-2.5 rounded-xl glass-input font-mono-num text-base"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="goal-date"
              className="block text-xs font-medium text-[#6B6257] mb-1.5"
            >
              Target Date
            </label>
            <input
              id="goal-date"
              type="date"
              value={targetDate}
              onChange={(e) => {
                setTargetDate(e.target.value);
                if (error) setError(null);
              }}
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
              {editingGoal ? 'Save Goal' : 'Create Goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface GoalAllocationModalProps {
  goal: SavingsGoal | null;
  mode: 'deposit' | 'withdraw';
  onClose: () => void;
}

export function GoalAllocationModal({ goal, mode, onClose }: GoalAllocationModalProps) {
  const { totals, allocateToGoal, formatAmount } = useFinance();
  const [amountText, setAmountText] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!goal) return;
    setAmountText('');
    setError(null);
  }, [goal, mode]);

  useEffect(() => {
    if (!goal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goal, onClose]);

  const { shouldRender, isLeaving } = useAnimatedPresence(goal !== null, 180);
  const [cachedGoal, setCachedGoal] = useState<SavingsGoal | null>(goal);

  useEffect(() => {
    if (goal) setCachedGoal(goal);
  }, [goal]);

  const activeGoal = goal ?? cachedGoal;
  if (!shouldRender || !activeGoal) return null;

  const maxAllowed =
    mode === 'deposit' ? totals.availableToAllocate : activeGoal.allocatedAmount;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(amountText.trim());
    const rounded = roundCurrency(parsed);
    if (!Number.isFinite(parsed) || rounded <= 0) {
      setError('Enter a valid amount of at least ₹0.01.');
      return;
    }

    const res = allocateToGoal(activeGoal.id, mode === 'deposit' ? parsed : -parsed);
    if (!res.ok) {
      setError(res.error ?? 'Could not update goal allocation.');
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
      aria-labelledby="alloc-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-[26px] glass-modal p-6 ${
          isLeaving ? 'animate-modal-exit' : 'animate-modal-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#C8B9A6] sm:hidden" />

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <LiquidGlassIcon
              icon={PiggyBank}
              tone={mode === 'deposit' ? 'sage' : 'champagne'}
              size="sm"
              shape="circle"
            />
            <h2 id="alloc-modal-title" className="text-xl font-bold text-[#1C1917]">
              {mode === 'deposit' ? 'Allocate Savings' : 'Withdraw from Goal'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close allocation modal"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/40"
          >
            <LiquidGlassIcon icon={X} tone="ivory" size="sm" shape="circle" interactive />
          </button>
        </div>

        <p className="mt-2 text-sm text-[#6B6257]">
          {activeGoal.name} ·{' '}
          {mode === 'deposit'
            ? `Unallocated balance available: ${formatAmount(totals.availableToAllocate)}`
            : `Currently allocated: ${formatAmount(activeGoal.allocatedAmount)}`}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="alloc-amount" className="text-xs font-medium text-[#6B6257]">
                Amount (INR ₹)
              </label>
              {maxAllowed > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const remainingNeed = roundCurrency(
                      Math.max(0, activeGoal.targetAmount - activeGoal.allocatedAmount)
                    );
                    const suggested =
                      mode === 'deposit' && remainingNeed > 0
                        ? roundCurrency(Math.min(maxAllowed, remainingNeed))
                        : roundCurrency(maxAllowed);
                    setAmountText(String(suggested));
                    setError(null);
                  }}
                  className="text-xs font-semibold text-[#15803D] hover:underline"
                >
                  Use max ({formatAmount(maxAllowed)})
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num text-sm text-[#6B6257]">
                ₹
              </span>
              <input
                id="alloc-amount"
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
              {mode === 'deposit' ? 'Allocate Funds' : 'Withdraw Funds'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
