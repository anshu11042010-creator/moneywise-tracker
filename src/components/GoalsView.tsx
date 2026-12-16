import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Minus,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useMountProgress } from '../hooks/useMountProgress';
import type { SavingsGoal } from '../types/finance';
import { formatDisplayDate, getTodayLocalDate } from '../utils/date';
import { computeGoalMetrics } from '../utils/financeEngine';
import { AnimatedNumber } from './AnimatedNumber';
import { ConfirmModal } from './ConfirmModal';
import { InnerGlassCard, OuterGlassCard } from './GlassCards';
import { GoalAllocationModal, GoalModal } from './GoalModal';
import { LiquidGlassIcon } from './LiquidGlassIcon';
import { WhatIfSimulatorCard } from './WhatIfSimulatorCard';

export function GoalsView() {
  const { goals, totals, deleteGoal, formatAmount } = useFinance();

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [allocState, setAllocState] = useState<{
    goal: SavingsGoal;
    mode: 'deposit' | 'withdraw';
  } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SavingsGoal | null>(null);

  const today = getTodayLocalDate();
  const progressReady = useMountProgress();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C1917]">
            Savings Goals
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[#6B6257]">
            Allocate pocket money safely across goals without double-counting
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingGoal(null);
            setGoalModalOpen(true);
          }}
          className="min-h-[44px] pl-2.5 pr-4.5 py-2 rounded-full glass-btn-primary text-sm flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <LiquidGlassIcon icon={Plus} tone="sage" size="xs" shape="circle" />
          <span>New Savings Goal</span>
        </button>
      </div>

      {/* Allocation Pool Overview */}
      <OuterGlassCard className="p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <LiquidGlassIcon icon={Target} tone="sage" size="md" shape="circle" interactive />
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
              Savings Allocation Pool
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#6B6257]">
              Each rupee can only be allocated to one goal at a time.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <InnerGlassCard interactive className="p-4">
            <p className="text-xs text-[#6B6257]">Current Balance</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-[#1C1917]">
              <AnimatedNumber
                value={totals.currentBalance}
                formatter={(val) =>
                  formatAmount(
                    Number.isInteger(totals.currentBalance)
                      ? Math.round(val)
                      : Math.round(val * 100) / 100
                  )
                }
              />
            </p>
            <p className="mt-1.5 text-[11px] leading-snug text-[#6B6257]">
              Total Income − Total Expenses ({formatAmount(totals.totalIncome)} −{' '}
              {formatAmount(totals.totalExpenses)})
            </p>
          </InnerGlassCard>
          <InnerGlassCard interactive className="p-4">
            <p className="text-xs text-[#6B6257]">Allocated to Goals</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-[#D96B43]">
              <AnimatedNumber
                value={totals.totalAllocatedSavings}
                formatter={(val) =>
                  formatAmount(
                    Number.isInteger(totals.totalAllocatedSavings)
                      ? Math.round(val)
                      : Math.round(val * 100) / 100
                  )
                }
              />
            </p>
            <p className="mt-1.5 text-[11px] leading-snug text-[#6B6257]">
              Total manually assigned across {goals.length}{' '}
              {goals.length === 1 ? 'savings goal' : 'savings goals'}
            </p>
          </InnerGlassCard>
          <InnerGlassCard interactive className="p-4">
            <p className="text-xs text-[#6B6257]">Available to Allocate</p>
            <p className="mt-1 font-mono-num text-xl font-bold text-[#15803D]">
              <AnimatedNumber
                value={totals.availableToAllocate}
                formatter={(val) =>
                  formatAmount(
                    Number.isInteger(totals.availableToAllocate)
                      ? Math.round(val)
                      : Math.round(val * 100) / 100
                  )
                }
              />
            </p>
            <p className="mt-1.5 text-[11px] leading-snug text-[#6B6257]">
              {totals.overAllocatedAmount > 0
                ? 'Current Balance − Allocated to Goals (clamped at ₹0)'
                : 'Current Balance − Allocated to Goals (ready to assign)'}
            </p>
          </InnerGlassCard>
        </div>

        {totals.overAllocatedAmount > 0 && (
          <InnerGlassCard
            tone="champagne"
            className="mt-4 flex items-center gap-2.5 text-xs font-medium text-[#92400E] px-4 py-3"
          >
            <LiquidGlassIcon icon={AlertTriangle} tone="champagne" size="xs" shape="circle" />
            <span>
              Your recent expenses lowered your current balance by{' '}
              {formatAmount(totals.overAllocatedAmount)} below total goal allocations. Withdraw from
              a goal or add income to rebalance.
            </span>
          </InnerGlassCard>
        )}
      </OuterGlassCard>

      {/* Goals Grid */}
      {goals.length === 0 ? (
        <OuterGlassCard className="py-14 px-6 text-center">
          <LiquidGlassIcon icon={Target} tone="sage" size="lg" shape="circle" className="mx-auto" />
          <h3 className="mt-4 font-display text-lg font-bold text-[#1C1917]">
            No savings goals yet
          </h3>
          <p className="mt-1.5 text-sm text-[#6B6257] max-w-md mx-auto">
            Create a goal with a target amount and deadline to track daily savings progress.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setGoalModalOpen(true);
            }}
            className="mt-5 min-h-[44px] px-5 py-2.5 rounded-full glass-btn-primary text-sm"
          >
            Create First Goal
          </button>
        </OuterGlassCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {goals.map((goal) => {
            const metrics = computeGoalMetrics(goal, today);
            const barColor = metrics.isOverdue ? 'bg-[#DC2626]' : 'bg-[#15803D]';

            return (
              <OuterGlassCard
                key={goal.id}
                as="article"
                interactive
                className="p-5 sm:p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <LiquidGlassIcon
                        icon={Target}
                        tone={
                          metrics.isCompleted
                            ? 'sage'
                            : metrics.isOverdue
                              ? 'rose'
                              : 'champagne'
                        }
                        size="md"
                        shape="circle"
                        interactive
                      />
                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-bold text-[#1C1917] truncate">
                          {goal.name}
                        </h3>
                        <p className="mt-1 text-xs text-[#6B6257]">
                          Target {formatDisplayDate(goal.targetDate)}
                          <span aria-hidden="true"> · </span>
                          Created {formatDisplayDate(goal.createdAt)}
                          {goal.isDemo && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>Demo</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGoal(goal);
                          setGoalModalOpen(true);
                        }}
                        aria-label={`Edit ${goal.name}`}
                        className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/40"
                      >
                        <LiquidGlassIcon
                          icon={Pencil}
                          tone="ivory"
                          size="sm"
                          shape="circle"
                          interactive
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(goal)}
                        aria-label={`Delete ${goal.name}`}
                        className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B91C1C]/40"
                      >
                        <LiquidGlassIcon
                          icon={Trash2}
                          tone="rose"
                          size="sm"
                          shape="circle"
                          interactive
                        />
                      </button>
                    </div>
                  </div>

                  {/* Explicit Status Indicator */}
                  <div className="mt-3">
                    {metrics.isCompleted ? (
                      <InnerGlassCard
                        tone="sage"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#15803D]"
                      >
                        <LiquidGlassIcon icon={CheckCircle2} tone="sage" size="2xs" shape="circle" />
                        <span>Goal Completed</span>
                      </InnerGlassCard>
                    ) : metrics.isOverdue ? (
                      <InnerGlassCard
                        tone="rose"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#B91C1C]"
                      >
                        <LiquidGlassIcon icon={AlertTriangle} tone="rose" size="2xs" shape="circle" />
                        <span>
                          Overdue by {Math.abs(metrics.daysRemaining)}{' '}
                          {Math.abs(metrics.daysRemaining) === 1 ? 'day' : 'days'}
                        </span>
                      </InnerGlassCard>
                    ) : (
                      <InnerGlassCard
                        tone="champagne"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#C2410C]"
                      >
                        <LiquidGlassIcon icon={Clock} tone="champagne" size="2xs" shape="circle" />
                        <span>
                          {metrics.daysRemaining === 0
                            ? 'Due today'
                            : `${metrics.daysRemaining} ${
                                metrics.daysRemaining === 1 ? 'day' : 'days'
                              } remaining`}
                        </span>
                      </InnerGlassCard>
                    )}
                  </div>

                  {/* Smooth Progress Bar */}
                  <InnerGlassCard className="mt-3.5 p-3.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs mb-2">
                      <span className="font-mono-num font-bold text-[#1C1917]">
                        {formatAmount(goal.allocatedAmount)}{' '}
                        <span className="font-normal text-[#6B6257]">
                          of {formatAmount(goal.targetAmount)}
                        </span>
                      </span>
                      <span className="font-mono-num font-semibold text-[#15803D]">
                        <AnimatedNumber
                          value={metrics.percentCompleted}
                          durationMs={620}
                          formatter={(val) => `${Math.round(val)}%`}
                        />
                      </span>
                    </div>
                    <div className="h-3 rounded-full glass-progress-track">
                      <div
                        className={`h-full rounded-full glass-progress-fill ${barColor}`}
                        style={{ width: `${progressReady ? metrics.percentCompleted : 0}%` }}
                      />
                    </div>
                  </InnerGlassCard>

                  {/* Key Metrics */}
                  <div className="mt-3.5 grid grid-cols-2 gap-3">
                    <InnerGlassCard interactive className="p-3">
                      <p className="text-xs text-[#6B6257]">Remaining</p>
                      <p className="mt-0.5 font-mono-num text-sm font-bold text-[#1C1917]">
                        {formatAmount(metrics.remainingAmount)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6B6257]">Target − Allocated</p>
                    </InnerGlassCard>
                    <InnerGlassCard interactive className="p-3">
                      <p className="text-xs text-[#6B6257]">Daily Savings Needed</p>
                      <p className="mt-0.5 font-mono-num text-sm font-bold text-[#1C1917]">
                        {metrics.isCompleted
                          ? 'Done'
                          : `${formatAmount(metrics.dailySavingsRequired)}/day`}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6B6257]">
                        {metrics.isCompleted
                          ? 'Goal target funded'
                          : metrics.daysRemaining > 0
                            ? 'Remaining ÷ Days left'
                            : 'Full remaining due'}
                      </p>
                    </InnerGlassCard>
                  </div>
                </div>

                {/* Allocation Actions */}
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={totals.availableToAllocate <= 0 || metrics.isCompleted}
                    onClick={() => setAllocState({ goal, mode: 'deposit' })}
                    className="flex-1 min-h-[44px] px-4 py-2 rounded-full glass-btn-primary disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed text-xs sm:text-sm flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <LiquidGlassIcon icon={Plus} tone="sage" size="2xs" shape="circle" />
                    <span>Add Savings</span>
                  </button>
                  <button
                    type="button"
                    disabled={goal.allocatedAmount <= 0}
                    onClick={() => setAllocState({ goal, mode: 'withdraw' })}
                    className="min-h-[44px] px-4 py-2 rounded-full glass-btn-secondary disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <LiquidGlassIcon icon={Minus} tone="ivory" size="2xs" shape="circle" />
                    <span>Withdraw</span>
                  </button>
                </div>
              </OuterGlassCard>
            );
          })}
        </div>
      )}

      {/* Interactive What-If Savings Simulator */}
      <WhatIfSimulatorCard />

      <GoalModal
        open={goalModalOpen}
        editingGoal={editingGoal}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
      />

      <GoalAllocationModal
        goal={allocState?.goal ?? null}
        mode={allocState?.mode ?? 'deposit'}
        onClose={() => setAllocState(null)}
      />

      <ConfirmModal
        open={pendingDelete !== null}
        title="Delete Savings Goal?"
        description={
          pendingDelete
            ? `Delete "${pendingDelete.name}"? Its ${formatAmount(
                pendingDelete.allocatedAmount
              )} allocation will return immediately to your unallocated balance.`
            : ''
        }
        confirmLabel="Delete Goal"
        onConfirm={() => {
          if (pendingDelete) deleteGoal(pendingDelete.id);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
