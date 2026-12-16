import { Calendar, CheckCircle2, SlidersHorizontal, Sparkles, Target } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { formatDisplayDate, getTodayLocalDate } from '../utils/date';
import { computeGoalMetrics } from '../utils/financeEngine';
import {
  computeWhatIfSimulation,
  SIMULATOR_DEFAULT_WEEKLY,
  SIMULATOR_MAX_WEEKLY,
  SIMULATOR_MIN_WEEKLY,
  SIMULATOR_STEP_WEEKLY,
} from '../utils/milestonesAndSimulator';
import { InnerGlassCard, OuterGlassCard } from './GlassCards';
import { LiquidGlassIcon } from './LiquidGlassIcon';

export function WhatIfSimulatorCard() {
  const { goals, formatAmount } = useFinance();
  const [weeklyExtraSavings, setWeeklyExtraSavings] = useState<number>(SIMULATOR_DEFAULT_WEEKLY);
  const [selectedGoalId, setSelectedGoalId] = useState<string>('');

  const todayStr = getTodayLocalDate();

  const activeGoal = useMemo(() => {
    if (goals.length === 0) return null;
    if (selectedGoalId) {
      const explicit = goals.find((g) => g.id === selectedGoalId);
      if (explicit) return explicit;
    }
    const firstActive = goals.find((g) => !computeGoalMetrics(g, todayStr).isCompleted);
    return firstActive ?? goals[0];
  }, [goals, selectedGoalId, todayStr]);

  const simulation = useMemo(
    () => computeWhatIfSimulation(activeGoal, weeklyExtraSavings, todayStr),
    [activeGoal, weeklyExtraSavings, todayStr]
  );

  return (
    <OuterGlassCard className="p-4 sm:p-6" aria-label="What-If Savings Simulator">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <LiquidGlassIcon icon={SlidersHorizontal} tone="coral" size="md" shape="circle" interactive />
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
              What-If Savings Simulator
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#6B6257]">
              See how small weekly savings can bring your goal closer.
            </p>
          </div>
        </div>

        {goals.length > 1 && activeGoal && (
          <div className="shrink-0">
            <label htmlFor="simulator-goal-select" className="sr-only">
              Select savings goal to simulate
            </label>
            <select
              id="simulator-goal-select"
              value={activeGoal.id}
              onChange={(e) => setSelectedGoalId(e.target.value)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-full glass-input text-xs font-semibold max-w-[230px]"
            >
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {simulation.status === 'no_active_goal' ? (
        <InnerGlassCard className="mt-4 p-5 text-center">
          <p className="text-sm font-semibold text-[#1C1917]">
            Create a savings goal to use this simulator.
          </p>
          <p className="mt-1 text-xs text-[#6B6257]">
            Once you add a goal, slide to test how weekly pocket-money cuts speed up your target.
          </p>
        </InnerGlassCard>
      ) : simulation.status === 'completed' ? (
        <InnerGlassCard tone="sage" className="mt-4 p-5 flex items-center gap-3">
          <LiquidGlassIcon icon={CheckCircle2} tone="sage" size="sm" shape="circle" />
          <div>
            <p className="text-sm font-semibold text-[#15803D]">
              Congratulations! This goal is already completed.
            </p>
            <p className="mt-0.5 text-xs text-[#4A433C]">
              {simulation.goalName} has reached 100% of its target.
              {goals.some((g) => !computeGoalMetrics(g, todayStr).isCompleted)
                ? ' Select another active goal above to simulate.'
                : ' Create a new goal whenever you are ready for your next target.'}
            </p>
          </div>
        </InnerGlassCard>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Interactive Weekly Extra Savings Slider */}
          <InnerGlassCard className="p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label
                htmlFor="weekly-extra-savings-slider"
                className="text-xs sm:text-sm font-semibold text-[#1C1917]"
              >
                Weekly Extra Savings by cutting snacks/entertainment.
              </label>
              <span className="font-mono-num text-base sm:text-lg font-bold text-[#15803D] shrink-0">
                {formatAmount(simulation.weeklyExtraSavings)}
                <span className="text-xs font-sans font-medium text-[#6B6257]"> / week</span>
              </span>
            </div>

            <div className="py-1">
              <input
                id="weekly-extra-savings-slider"
                type="range"
                min={SIMULATOR_MIN_WEEKLY}
                max={SIMULATOR_MAX_WEEKLY}
                step={SIMULATOR_STEP_WEEKLY}
                value={simulation.weeklyExtraSavings}
                onChange={(e) => setWeeklyExtraSavings(Number(e.target.value))}
                aria-label="Weekly Extra Savings by cutting snacks or entertainment"
                aria-valuetext={`${formatAmount(simulation.weeklyExtraSavings)} per week`}
                className="w-full glass-range-slider bg-[rgba(90,72,52,0.14)]"
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono-num text-[#6B6257]">
              <span>{formatAmount(SIMULATOR_MIN_WEEKLY)}</span>
              <span>{formatAmount(250)}</span>
              <span>{formatAmount(SIMULATOR_MAX_WEEKLY)}</span>
            </div>
          </InnerGlassCard>

          {/* Simulation Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <InnerGlassCard interactive className="p-3.5">
              <p className="text-[11px] text-[#6B6257]">Extra monthly savings</p>
              <p className="mt-1 font-mono-num text-base sm:text-lg font-bold text-[#15803D]">
                {formatAmount(simulation.extraMonthlySavings)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B6257]">
                {formatAmount(simulation.weeklyExtraSavings)} × 4 ({formatAmount(simulation.extraDailySavings)}/day)
              </p>
            </InnerGlassCard>

            <InnerGlassCard interactive className="p-3.5">
              <p className="text-[11px] text-[#6B6257]">Remaining goal amount</p>
              <p className="mt-1 font-mono-num text-base sm:text-lg font-bold text-[#1C1917]">
                {formatAmount(simulation.remainingAmount)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B6257] truncate">
                {simulation.goalName}
                {simulation.targetDate ? ` · Target ${formatDisplayDate(simulation.targetDate)}` : ''}
              </p>
            </InnerGlassCard>

            <InnerGlassCard interactive className="p-3.5">
              <p className="text-[11px] text-[#6B6257]">Current estimated completion</p>
              <p className="mt-1 font-mono-num text-sm sm:text-base font-bold text-[#1C1917]">
                {simulation.currentEstimatedCompletionDate
                  ? formatDisplayDate(simulation.currentEstimatedCompletionDate)
                  : 'Unavailable'}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B6257]">
                {simulation.baselineDailyPace !== null
                  ? `At ${formatAmount(simulation.baselineDailyPace)}/day current pace`
                  : 'Baseline pace unavailable'}
              </p>
            </InnerGlassCard>

            <InnerGlassCard
              interactive
              tone={simulation.status === 'ready' && simulation.daysSaved > 0 ? 'sage' : 'default'}
              className="p-3.5"
            >
              <p className="text-[11px] text-[#6B6257]">New estimated completion</p>
              <p
                className={`mt-1 font-mono-num text-sm sm:text-base font-bold ${
                  simulation.newEstimatedCompletionDate ? 'text-[#15803D]' : 'text-[#1C1917]'
                }`}
              >
                {simulation.newEstimatedCompletionDate
                  ? formatDisplayDate(simulation.newEstimatedCompletionDate)
                  : 'Unavailable'}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B6257]">
                {simulation.projectedDailyPace !== null
                  ? `At ${formatAmount(simulation.projectedDailyPace)}/day boosted pace`
                  : 'Needs baseline pace & future target'}
              </p>
            </InnerGlassCard>
          </div>

          {/* Outcome / Edge-Case Summary Banner */}
          {simulation.status === 'ready' ? (
            <InnerGlassCard
              tone={simulation.weeklyExtraSavings > 0 && simulation.daysSaved > 0 ? 'sage' : 'default'}
              className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="flex items-start sm:items-center gap-2.5">
                <LiquidGlassIcon
                  icon={simulation.weeklyExtraSavings > 0 ? Sparkles : Target}
                  tone={simulation.weeklyExtraSavings > 0 && simulation.daysSaved > 0 ? 'sage' : 'ivory'}
                  size="xs"
                  shape="circle"
                />
                <div className="text-xs sm:text-sm text-[#1C1917]">
                  <p className="font-semibold">
                    {simulation.weeklyExtraSavings === 0
                      ? 'No additional savings benefit at ₹0/week.'
                      : simulation.message}
                  </p>
                  <p className="mt-0.5 text-[11px] sm:text-xs text-[#5C5349]">
                    Extra monthly savings: {formatAmount(simulation.extraMonthlySavings)}. Current
                    estimated completion:{' '}
                    {formatDisplayDate(simulation.currentEstimatedCompletionDate!)}. New estimated
                    completion: {formatDisplayDate(simulation.newEstimatedCompletionDate!)}.
                  </p>
                </div>
              </div>

              {simulation.meetsTargetWithExtra === false && simulation.targetDate && (
                <span className="text-[11px] font-medium text-[#92400E] shrink-0">
                  Projected after target ({formatDisplayDate(simulation.targetDate)})
                </span>
              )}
            </InnerGlassCard>
          ) : (
            <InnerGlassCard tone="champagne" className="px-4 py-3 flex items-start gap-2.5">
              <LiquidGlassIcon icon={Calendar} tone="champagne" size="xs" shape="circle" />
              <div className="text-xs sm:text-sm text-[#4A433C]">
                <p className="font-semibold text-[#92400E]">{simulation.message}</p>
                <p className="mt-0.5 text-[11px] sm:text-xs text-[#5C5349]">
                  {simulation.weeklyExtraSavings === 0
                    ? 'No additional savings benefit at ₹0/week.'
                    : `Extra monthly savings: ${formatAmount(
                        simulation.extraMonthlySavings
                      )} (${formatAmount(simulation.extraDailySavings)}/day) toward ${formatAmount(
                        simulation.remainingAmount
                      )} remaining.`}
                </p>
              </div>
            </InnerGlassCard>
          )}
        </div>
      )}
    </OuterGlassCard>
  );
}
