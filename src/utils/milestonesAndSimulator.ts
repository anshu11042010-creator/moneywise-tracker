import type { SavingsGoal, Transaction } from '../types/finance';
import { daysBetweenLocalDates, isValidLocalDate, shiftLocalDate } from './date';
import {
  computeGoalMetrics,
  computeNoSpendStreak,
  roundCurrency,
  type GoalMetrics,
} from './financeEngine';

export const SIMULATOR_MIN_WEEKLY = 0;
export const SIMULATOR_MAX_WEEKLY = 500;
export const SIMULATOR_STEP_WEEKLY = 10;
export const SIMULATOR_DEFAULT_WEEKLY = 100;
const MAX_PROJECTION_DAYS = 3650;

export type SimulatorStatus =
  | 'no_active_goal'
  | 'invalid_goal'
  | 'completed'
  | 'invalid_target_date'
  | 'past_target_date'
  | 'missing_baseline_pace'
  | 'ready';

export interface WhatIfSimulationResult {
  status: SimulatorStatus;
  goalId: string | null;
  goalName: string | null;
  weeklyExtraSavings: number;
  extraMonthlySavings: number;
  extraDailySavings: number;
  remainingAmount: number;
  targetDate: string | null;
  daysRemainingToTarget: number;
  baselineDailyPace: number | null;
  projectedDailyPace: number | null;
  currentEstimatedDays: number | null;
  newEstimatedDays: number | null;
  currentEstimatedCompletionDate: string | null;
  newEstimatedCompletionDate: string | null;
  daysSaved: number;
  meetsTargetOnBaseline: boolean | null;
  meetsTargetWithExtra: boolean | null;
  message: string;
}

export function clampWeeklyExtraSavings(raw: number): number {
  if (!Number.isFinite(raw)) return SIMULATOR_DEFAULT_WEEKLY;
  const clamped = Math.min(SIMULATOR_MAX_WEEKLY, Math.max(SIMULATOR_MIN_WEEKLY, raw));
  const stepped = Math.round(clamped / SIMULATOR_STEP_WEEKLY) * SIMULATOR_STEP_WEEKLY;
  return roundCurrency(stepped);
}

export function computeWhatIfSimulation(
  goal: SavingsGoal | null | undefined,
  weeklyExtraSavingsInput: number,
  todayStr: string
): WhatIfSimulationResult {
  const weeklyExtraSavings = clampWeeklyExtraSavings(weeklyExtraSavingsInput);
  const extraMonthlySavings = roundCurrency(weeklyExtraSavings * 4);
  const extraDailySavings = roundCurrency(weeklyExtraSavings / 7);

  if (!goal) {
    return {
      status: 'no_active_goal',
      goalId: null,
      goalName: null,
      weeklyExtraSavings,
      extraMonthlySavings,
      extraDailySavings,
      remainingAmount: 0,
      targetDate: null,
      daysRemainingToTarget: 0,
      baselineDailyPace: null,
      projectedDailyPace: null,
      currentEstimatedDays: null,
      newEstimatedDays: null,
      currentEstimatedCompletionDate: null,
      newEstimatedCompletionDate: null,
      daysSaved: 0,
      meetsTargetOnBaseline: null,
      meetsTargetWithExtra: null,
      message: 'Create a savings goal to use this simulator.',
    };
  }

  const hasValidAmounts =
    typeof goal.targetAmount === 'number' &&
    Number.isFinite(goal.targetAmount) &&
    goal.targetAmount > 0 &&
    typeof goal.allocatedAmount === 'number' &&
    Number.isFinite(goal.allocatedAmount) &&
    goal.allocatedAmount >= 0;

  if (!hasValidAmounts) {
    return {
      status: 'invalid_goal',
      goalId: typeof goal.id === 'string' ? goal.id : null,
      goalName: typeof goal.name === 'string' && goal.name.trim() ? goal.name.trim() : 'Savings Goal',
      weeklyExtraSavings,
      extraMonthlySavings,
      extraDailySavings,
      remainingAmount: 0,
      targetDate: null,
      daysRemainingToTarget: 0,
      baselineDailyPace: null,
      projectedDailyPace: null,
      currentEstimatedDays: null,
      newEstimatedDays: null,
      currentEstimatedCompletionDate: null,
      newEstimatedCompletionDate: null,
      daysSaved: 0,
      meetsTargetOnBaseline: null,
      meetsTargetWithExtra: null,
      message: 'This goal has invalid amount data and cannot be simulated safely.',
    };
  }

  const metrics: GoalMetrics = computeGoalMetrics(goal, todayStr);
  const cleanName = goal.name.trim() || 'Savings Goal';

  if (metrics.isCompleted || metrics.remainingAmount <= 0) {
    return {
      status: 'completed',
      goalId: goal.id,
      goalName: cleanName,
      weeklyExtraSavings,
      extraMonthlySavings,
      extraDailySavings,
      remainingAmount: 0,
      targetDate: isValidLocalDate(goal.targetDate) ? goal.targetDate : null,
      daysRemainingToTarget: metrics.daysRemaining,
      baselineDailyPace: null,
      projectedDailyPace: null,
      currentEstimatedDays: null,
      newEstimatedDays: null,
      currentEstimatedCompletionDate: null,
      newEstimatedCompletionDate: null,
      daysSaved: 0,
      meetsTargetOnBaseline: null,
      meetsTargetWithExtra: null,
      message: 'Congratulations! This goal is already completed.',
    };
  }

  if (!isValidLocalDate(goal.targetDate)) {
    return {
      status: 'invalid_target_date',
      goalId: goal.id,
      goalName: cleanName,
      weeklyExtraSavings,
      extraMonthlySavings,
      extraDailySavings,
      remainingAmount: metrics.remainingAmount,
      targetDate: null,
      daysRemainingToTarget: 0,
      baselineDailyPace: null,
      projectedDailyPace: null,
      currentEstimatedDays: null,
      newEstimatedDays: null,
      currentEstimatedCompletionDate: null,
      newEstimatedCompletionDate: null,
      daysSaved: 0,
      meetsTargetOnBaseline: null,
      meetsTargetWithExtra: null,
      message:
        'Target date is missing or invalid, so a completion timeline cannot be projected.',
    };
  }

  if (metrics.daysRemaining < 0) {
    return {
      status: 'past_target_date',
      goalId: goal.id,
      goalName: cleanName,
      weeklyExtraSavings,
      extraMonthlySavings,
      extraDailySavings,
      remainingAmount: metrics.remainingAmount,
      targetDate: goal.targetDate,
      daysRemainingToTarget: metrics.daysRemaining,
      baselineDailyPace: null,
      projectedDailyPace: null,
      currentEstimatedDays: null,
      newEstimatedDays: null,
      currentEstimatedCompletionDate: null,
      newEstimatedCompletionDate: null,
      daysSaved: 0,
      meetsTargetOnBaseline: null,
      meetsTargetWithExtra: null,
      message:
        'This goal’s target date has already passed. Update the target date to simulate a new timeline.',
    };
  }

  // Derive a real baseline daily pace strictly from goal's allocated savings & elapsed days.
  // Never invent a baseline pace when allocatedAmount <= 0 or fewer than 1 elapsed day exists.
  const hasValidCreatedAt = isValidLocalDate(goal.createdAt) && goal.createdAt <= todayStr;
  const elapsedDays = hasValidCreatedAt ? daysBetweenLocalDates(goal.createdAt, todayStr) : 0;
  const allocated = roundCurrency(goal.allocatedAmount);

  if (allocated <= 0 || elapsedDays < 1) {
    const reason =
      allocated <= 0
        ? 'Baseline savings pace is unavailable because no funds have been allocated to this goal yet.'
        : 'Baseline savings pace is unavailable on day zero because at least one elapsed day is needed to measure pace.';

    return {
      status: 'missing_baseline_pace',
      goalId: goal.id,
      goalName: cleanName,
      weeklyExtraSavings,
      extraMonthlySavings,
      extraDailySavings,
      remainingAmount: metrics.remainingAmount,
      targetDate: goal.targetDate,
      daysRemainingToTarget: metrics.daysRemaining,
      baselineDailyPace: null,
      projectedDailyPace: null,
      currentEstimatedDays: null,
      newEstimatedDays: null,
      currentEstimatedCompletionDate: null,
      newEstimatedCompletionDate: null,
      daysSaved: 0,
      meetsTargetOnBaseline: null,
      meetsTargetWithExtra: null,
      message: reason,
    };
  }

  const rawBaselineDailyPace = allocated / elapsedDays;
  const rawExtraDailyPace = weeklyExtraSavings / 7;
  const rawNewDailyPace = rawBaselineDailyPace + rawExtraDailyPace;

  const currentEstimatedDays = Math.min(
    MAX_PROJECTION_DAYS,
    Math.max(1, Math.ceil(metrics.remainingAmount / rawBaselineDailyPace))
  );
  const newEstimatedDays = Math.min(
    MAX_PROJECTION_DAYS,
    Math.max(1, Math.ceil(metrics.remainingAmount / rawNewDailyPace))
  );

  const currentEstimatedCompletionDate = shiftLocalDate(todayStr, currentEstimatedDays);
  const newEstimatedCompletionDate = shiftLocalDate(todayStr, newEstimatedDays);
  const daysSaved = Math.max(0, currentEstimatedDays - newEstimatedDays);

  const meetsTargetOnBaseline = currentEstimatedCompletionDate <= goal.targetDate;
  const meetsTargetWithExtra = newEstimatedCompletionDate <= goal.targetDate;

  let message = 'Set weekly extra savings above ₹0 to see how much faster you can reach your goal.';
  if (weeklyExtraSavings > 0) {
    message =
      daysSaved > 0
        ? `You could reach your goal ${daysSaved} ${daysSaved === 1 ? 'day' : 'days'} earlier!`
        : 'This extra weekly boost adds to your monthly savings, though completion still falls on the same rounded day.';
  }

  return {
    status: 'ready',
    goalId: goal.id,
    goalName: cleanName,
    weeklyExtraSavings,
    extraMonthlySavings,
    extraDailySavings,
    remainingAmount: metrics.remainingAmount,
    targetDate: goal.targetDate,
    daysRemainingToTarget: metrics.daysRemaining,
    baselineDailyPace: roundCurrency(rawBaselineDailyPace),
    projectedDailyPace: roundCurrency(rawNewDailyPace),
    currentEstimatedDays,
    newEstimatedDays,
    currentEstimatedCompletionDate,
    newEstimatedCompletionDate,
    daysSaved,
    meetsTargetOnBaseline,
    meetsTargetWithExtra,
    message,
  };
}

export type MilestoneBadgeId =
  | 'first_step'
  | 'halfway_hero'
  | 'no_spend_pro'
  | 'goal_crusher';

export interface MilestoneBadge {
  id: MilestoneBadgeId;
  name: string;
  description: string;
  unlocked: boolean;
  progressHint: string;
}

export function computeSavingsMilestones(
  transactions: Transaction[],
  goals: SavingsGoal[],
  todayStr: string
): MilestoneBadge[] {
  const hasValidIncome = transactions.some(
    (tx) =>
      tx.type === 'income' &&
      typeof tx.amount === 'number' &&
      Number.isFinite(tx.amount) &&
      roundCurrency(tx.amount) > 0 &&
      isValidLocalDate(tx.date)
  );
  const hasPositiveGoalAllocation = goals.some(
    (g) =>
      typeof g.allocatedAmount === 'number' &&
      Number.isFinite(g.allocatedAmount) &&
      roundCurrency(g.allocatedAmount) > 0
  );
  const firstStepUnlocked = hasValidIncome || hasPositiveGoalAllocation;

  let highestGoalPct = 0;
  let hasHalfwayGoal = false;
  let hasCompletedGoal = false;

  for (const goal of goals) {
    if (
      typeof goal.targetAmount !== 'number' ||
      !Number.isFinite(goal.targetAmount) ||
      goal.targetAmount <= 0 ||
      typeof goal.allocatedAmount !== 'number' ||
      !Number.isFinite(goal.allocatedAmount) ||
      goal.allocatedAmount < 0
    ) {
      continue;
    }
    const metrics = computeGoalMetrics(goal, todayStr);
    if (metrics.percentCompleted > highestGoalPct) {
      highestGoalPct = metrics.percentCompleted;
    }
    if (metrics.percentCompleted >= 50) {
      hasHalfwayGoal = true;
    }
    if (metrics.isCompleted) {
      hasCompletedGoal = true;
    }
  }

  const streak = computeNoSpendStreak(transactions, todayStr);
  const noSpendProUnlocked = streak.bestStreak >= 3;

  return [
    {
      id: 'first_step',
      name: 'First Step',
      description: 'You took your first step toward better money management.',
      unlocked: firstStepUnlocked,
      progressHint: firstStepUnlocked
        ? 'Unlocked via Money In or goal allocation'
        : 'Log a Money In entry or allocate savings to a goal',
    },
    {
      id: 'halfway_hero',
      name: 'Halfway Hero',
      description: "You've reached at least 50% of a savings goal.",
      unlocked: hasHalfwayGoal,
      progressHint: hasHalfwayGoal
        ? '50%+ goal progress achieved'
        : goals.length > 0
          ? `Best goal progress: ${highestGoalPct}% / 50%`
          : 'Create and fund a goal to 50%',
    },
    {
      id: 'no_spend_pro',
      name: '3-Day No-Spend Pro',
      description: 'You completed three consecutive days without spending.',
      unlocked: noSpendProUnlocked,
      progressHint: noSpendProUnlocked
        ? `Best no-spend streak: ${streak.bestStreak} days`
        : `Best streak: ${streak.bestStreak} / 3 days`,
    },
    {
      id: 'goal_crusher',
      name: 'Goal Crusher',
      description: 'You successfully completed a savings goal.',
      unlocked: hasCompletedGoal,
      progressHint: hasCompletedGoal
        ? '100% goal completion achieved'
        : 'Fund any savings goal to 100%',
    },
  ];
}
