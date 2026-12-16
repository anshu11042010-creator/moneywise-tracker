import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Flame,
  Gauge,
  PieChart as PieChartIcon,
  PiggyBank,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import { useMountProgress } from '../hooks/useMountProgress';
import type { NavTab, Transaction } from '../types/finance';
import { CategoryIcon } from '../utils/categoryIcons';
import {
  computeCashflowSeries,
  computeCategoryBreakdown,
  computePeriodSummary,
} from '../utils/financeEngine';
import { AnimatedNumber } from './AnimatedNumber';
import { InnerGlassCard, OuterGlassCard } from './GlassCards';
import { LiquidGlassIcon, type LiquidGlassIconTone } from './LiquidGlassIcon';
import { SavingsMilestonesCard } from './SavingsMilestonesCard';
import {
  formatDisplayDate,
  getLocalMonthKey,
  getStartOfWeekLocal,
  getTodayLocalDate,
  isDateInRange,
} from '../utils/date';

const CATEGORY_COLORS = [
  '#D96B43',
  '#1C1917',
  '#EAB308',
  '#3B82F6',
  '#15803D',
  '#A855F7',
  '#EC4899',
  '#78716C',
];

const CREAM_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(251, 247, 240, 0.96)',
  border: '1px solid rgba(255, 255, 255, 0.9)',
  borderRadius: '14px',
  color: '#1C1917',
  fontSize: '12px',
  boxShadow: '0 14px 32px rgba(58, 42, 26, 0.14)',
  backdropFilter: 'blur(12px)',
};

const CREAM_TOOLTIP_LABEL_STYLE = {
  color: '#1C1917',
  fontWeight: 600,
  marginBottom: '4px',
};

const CREAM_TOOLTIP_ITEM_STYLE = {
  color: '#2B2622',
  paddingTop: '2px',
  paddingBottom: '2px',
};

type TimeframeOption = 'all' | 'month' | 'week';

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  onAddTransaction: (defaultType?: 'income' | 'expense') => void;
  onEditTransaction: (tx: Transaction) => void;
  onRequestClearDemo: () => void;
}

export function DashboardView({
  onNavigate,
  onAddTransaction,
  onEditTransaction,
  onRequestClearDemo,
}: DashboardViewProps) {
  const {
    transactions,
    goals,
    hasDemoData,
    totals,
    budgetSummary,
    streak,
    alerts,
    coachTips,
    formatAmount,
  } = useFinance();

  const [timeframe, setTimeframe] = useState<TimeframeOption>('all');
  const progressReady = useMountProgress();

  const todayStr = getTodayLocalDate();

  const filteredTransactions = useMemo(() => {
    if (timeframe === 'all') return transactions;
    if (timeframe === 'month') {
      const monthKey = getLocalMonthKey(todayStr);
      return transactions.filter((tx) => getLocalMonthKey(tx.date) === monthKey);
    }
    const weekStart = getStartOfWeekLocal(todayStr);
    return transactions.filter((tx) => isDateInRange(tx.date, weekStart, todayStr));
  }, [transactions, timeframe, todayStr]);

  const periodStats = useMemo(() => {
    const summary = computePeriodSummary(filteredTransactions);
    const balance = timeframe === 'all' ? totals.currentBalance : summary.net;

    return {
      income: summary.income,
      expenses: summary.expenses,
      balance,
      savingsRate: summary.savingsRatePct,
      incomeCount: summary.incomeCount,
      expenseCount: summary.expenseCount,
    };
  }, [filteredTransactions, timeframe, totals.currentBalance]);

  const incomeVsExpenseSeries = useMemo(
    () => computeCashflowSeries(filteredTransactions, timeframe, todayStr),
    [filteredTransactions, timeframe, todayStr]
  );

  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(filteredTransactions),
    [filteredTransactions]
  );

  const recentTransactions = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return b.createdAt.localeCompare(a.createdAt);
        })
        .slice(0, 5),
    [transactions]
  );

  const summaryCards: Array<{
    label: string;
    numericValue: number;
    isPercent?: boolean;
    subtext: string;
    subtone: string;
    icon: typeof Wallet;
    tone: LiquidGlassIconTone;
  }> = [
    {
      label: 'Total Income',
      numericValue: periodStats.income,
      subtext: `${periodStats.incomeCount} ${periodStats.incomeCount === 1 ? 'entry' : 'entries'}`,
      subtone: 'text-[#15803D]',
      icon: ArrowDownLeft,
      tone: 'sage',
    },
    {
      label: 'Total Expenses',
      numericValue: periodStats.expenses,
      subtext: `${periodStats.expenseCount} ${periodStats.expenseCount === 1 ? 'entry' : 'entries'}`,
      subtone: 'text-[#B91C1C]',
      icon: ArrowUpRight,
      tone: 'coral',
    },
    {
      label: timeframe === 'all' ? 'Current Balance' : 'Net Cashflow',
      numericValue: periodStats.balance,
      subtext: `${formatAmount(totals.availableToAllocate)} unallocated`,
      subtone: 'text-[#6B6257]',
      icon: Wallet,
      tone: 'ivory',
    },
    {
      label: 'Savings Rate',
      numericValue: periodStats.savingsRate,
      isPercent: true,
      subtext: `${formatAmount(totals.totalAllocatedSavings)} in ${goals.length} ${
        goals.length === 1 ? 'goal' : 'goals'
      }`,
      subtone: 'text-[#6B6257]',
      icon: PiggyBank,
      tone: 'champagne',
    },
  ];

  const budgetBarWidth = Math.min(100, Math.max(0, budgetSummary.utilizationPct));
  const budgetBarColor =
    budgetSummary.status === 'exceeded'
      ? 'bg-[#DC2626]'
      : budgetSummary.status === 'warning'
        ? 'bg-[#D97706]'
        : 'bg-[#15803D]';

  return (
    <div className="space-y-5">
      {/* Workspace Header matching Glassy Dashboard V2 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C1917]">
            Dashboard
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[#6B6257]">
            See where your money comes from and where it goes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div
            role="group"
            aria-label="Dashboard timeframe"
            className="glass-subsurface rounded-full p-1 inline-flex items-center gap-0.5"
          >
            {(
              [
                { id: 'all', label: 'All time' },
                { id: 'month', label: 'This month' },
                { id: 'week', label: 'This week' },
              ] as const
            ).map((opt) => {
              const active = timeframe === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeframe(opt.id)}
                  className={`min-h-[34px] px-3.5 py-1 rounded-full text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                    active
                      ? 'glass-pill-active'
                      : 'text-[#5C5349] hover:text-[#1C1917] hover:bg-white/35'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {hasDemoData && (
            <button
              type="button"
              onClick={onRequestClearDemo}
              className="min-h-[40px] px-3.5 py-1.5 rounded-full glass-btn-secondary text-xs font-semibold whitespace-nowrap"
            >
              Clear Demo
            </button>
          )}
        </div>
      </div>

      {/* 4 Financial Summary Cards in 1 Desktop Row */}
      <section aria-label="Financial summary">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
          {summaryCards.map((card) => (
            <OuterGlassCard
              key={card.label}
              as="div"
              interactive
              className="p-4 sm:p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <LiquidGlassIcon
                    icon={card.icon}
                    tone={card.tone}
                    size="sm"
                    shape="circle"
                    interactive
                  />
                  <p className="text-xs font-medium text-[#5C5349] truncate">{card.label}</p>
                </div>

                <p className="mt-3 font-mono-num text-2xl sm:text-[28px] leading-tight font-bold tracking-tight text-[#1C1917] truncate">
                  <AnimatedNumber
                    value={card.numericValue}
                    formatter={(val) =>
                      card.isPercent
                        ? `${(Math.round(val * 10) / 10).toFixed(
                            Number.isInteger(card.numericValue) ? 0 : 1
                          )}%`
                        : formatAmount(
                            Number.isInteger(card.numericValue)
                              ? Math.round(val)
                              : Math.round(val * 100) / 100
                          )
                    }
                  />
                </p>
              </div>

              <InnerGlassCard className="mt-3 px-2.5 py-1.5">
                <p className={`text-xs font-medium truncate ${card.subtone}`}>{card.subtext}</p>
              </InnerGlassCard>
            </OuterGlassCard>
          ))}
        </div>
      </section>

      {/* Two Large Analytics Panels (Income vs Expenses & Spending by Category) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Left: Income vs Expenses Smooth Curve Chart */}
        <OuterGlassCard className="lg:col-span-7 p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <LiquidGlassIcon icon={BarChart3} tone="coral" size="sm" shape="circle" interactive />
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                  Income vs expenses
                </h2>
                <p className="mt-0.5 text-xs text-[#6B6257]">
                  Hover the chart to compare any point
                </p>
              </div>
            </div>
            <InnerGlassCard className="px-3 py-1.5 flex items-center gap-3.5 text-xs font-medium text-[#5C5349] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#D96B43]" aria-hidden="true" />
                <span>Income</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#1C1917]" aria-hidden="true" />
                <span>Expenses</span>
              </span>
            </InnerGlassCard>
          </div>

          {incomeVsExpenseSeries.length === 0 ? (
            <InnerGlassCard className="h-64 flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-semibold text-[#1C1917]">No cashflow activity yet</p>
              <p className="mt-1 text-xs text-[#6B6257]">
                Add an income or expense entry to compare inflows and spending.
              </p>
              <button
                type="button"
                onClick={() => onAddTransaction('income')}
                className="mt-3.5 min-h-[40px] px-4 py-2 rounded-full glass-btn-primary text-xs"
              >
                Add Entry
              </button>
            </InnerGlassCard>
          ) : (
            <InnerGlassCard className="h-64 w-full p-2.5">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={incomeVsExpenseSeries}
                  margin={{ top: 10, right: 10, left: -12, bottom: 2 }}
                >
                  <defs>
                    <linearGradient id="v2IncomeArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#D96B43" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#D96B43" stopOpacity={0.01} />
                    </linearGradient>
                    <linearGradient id="v2ExpenseArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1C1917" stopOpacity={0.12} />
                      <stop offset="95%" stopColor="#1C1917" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(28, 25, 23, 0.08)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#6B6257', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#6B6257', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${v}`}
                  />
                  <Tooltip
                    cursor={{ stroke: 'rgba(28, 25, 23, 0.22)', strokeWidth: 1 }}
                    wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                    contentStyle={CREAM_TOOLTIP_STYLE}
                    labelStyle={CREAM_TOOLTIP_LABEL_STYLE}
                    itemStyle={CREAM_TOOLTIP_ITEM_STYLE}
                    formatter={(val, name) => [
                      formatAmount(Number(val)),
                      name === 'income' ? 'Income' : 'Expenses',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="income"
                    stroke="#D96B43"
                    strokeWidth={2.25}
                    fill="url(#v2IncomeArea)"
                    isAnimationActive
                    animationBegin={80}
                    animationDuration={850}
                    animationEasing="ease-out"
                    activeDot={{ r: 4.5, fill: '#D96B43', stroke: '#FAF6EF', strokeWidth: 2 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="expense"
                    stroke="#1C1917"
                    strokeWidth={2}
                    fill="url(#v2ExpenseArea)"
                    isAnimationActive
                    animationBegin={180}
                    animationDuration={850}
                    animationEasing="ease-out"
                    activeDot={{ r: 4.5, fill: '#1C1917', stroke: '#FAF6EF', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </InnerGlassCard>
          )}
        </OuterGlassCard>

        {/* Right: Spending by Category Donut + Breakdown Bars */}
        <OuterGlassCard className="lg:col-span-5 p-4 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-3">
              <LiquidGlassIcon
                icon={PieChartIcon}
                tone="champagne"
                size="sm"
                shape="circle"
                interactive
              />
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                  Spending by category
                </h2>
                <p className="mt-0.5 text-xs text-[#6B6257]">
                  Share of expenses by category
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="min-h-[34px] pl-3 pr-2 py-1 rounded-full glass-btn-secondary text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>Full Charts</span>
              <LiquidGlassIcon icon={ArrowRight} tone="ivory" size="2xs" shape="circle" />
            </button>
          </div>

          {categoryBreakdown.length === 0 ? (
            <InnerGlassCard className="h-64 flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-semibold text-[#1C1917]">No expenses in this period</p>
              <p className="mt-1 text-xs text-[#6B6257]">
                Log an expense to visualize category distribution.
              </p>
              <button
                type="button"
                onClick={() => onAddTransaction('expense')}
                className="mt-3.5 min-h-[40px] px-4 py-2 rounded-full glass-btn-primary text-xs"
              >
                Log Expense
              </button>
            </InnerGlassCard>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-3.5 my-auto">
              {/* Donut with centered Total Spent */}
              <InnerGlassCard className="sm:col-span-5 h-52 p-2">
                <div className="relative w-full h-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryBreakdown}
                        dataKey="amount"
                        nameKey="category"
                        innerRadius={48}
                        outerRadius={68}
                        paddingAngle={3}
                        stroke="transparent"
                        isAnimationActive
                        animationBegin={120}
                        animationDuration={850}
                        animationEasing="ease-out"
                      >
                        {categoryBreakdown.map((entry, idx) => (
                          <Cell
                            key={entry.category}
                            fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        wrapperStyle={{ outline: 'none', pointerEvents: 'none', zIndex: 20 }}
                        contentStyle={CREAM_TOOLTIP_STYLE}
                        labelStyle={CREAM_TOOLTIP_LABEL_STYLE}
                        itemStyle={CREAM_TOOLTIP_ITEM_STYLE}
                        formatter={(val) => [formatAmount(Number(val)), 'Spent']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                    <span className="text-[10px] font-medium text-[#6B6257]">Total spent</span>
                    <span className="font-mono-num text-sm font-bold text-[#1C1917] leading-tight mt-0.5">
                      <AnimatedNumber
                        value={periodStats.expenses}
                        formatter={(val) =>
                          formatAmount(
                            Number.isInteger(periodStats.expenses)
                              ? Math.round(val)
                              : Math.round(val * 100) / 100
                          )
                        }
                      />
                    </span>
                  </div>
                </div>
              </InnerGlassCard>

              {/* Right-side Category Bars */}
              <div className="sm:col-span-7 space-y-2">
                {categoryBreakdown.slice(0, 5).map((item, idx) => {
                  const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                  return (
                    <InnerGlassCard key={item.category} interactive className="px-3 py-2 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-2 min-w-0 font-medium text-[#1C1917]">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: color }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.category}</span>
                        </span>
                        <span className="font-mono-num font-semibold text-[#5C5349] shrink-0">
                          <AnimatedNumber
                            value={item.sharePct}
                            durationMs={560}
                            formatter={(val) => `${Math.round(val)}%`}
                          />
                        </span>
                      </div>
                      <div className="h-2 rounded-full glass-progress-track">
                        <div
                          className="h-full rounded-full glass-progress-fill"
                          style={{
                            width: `${progressReady ? Math.max(4, item.sharePct) : 0}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>
                    </InnerGlassCard>
                  );
                })}
              </div>
            </div>
          )}
        </OuterGlassCard>
      </div>

      {/* Budget Monitor & No-Spend Streak */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <OuterGlassCard className="lg:col-span-7 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <LiquidGlassIcon icon={Gauge} tone="champagne" size="sm" shape="circle" interactive />
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                  Monthly Budget Monitor
                </h2>
                <p className="mt-0.5 text-xs text-[#6B6257]">
                  Current calendar month spending vs. limit
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="min-h-[36px] px-3.5 py-1.5 rounded-full glass-btn-secondary text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Edit Budget
            </button>
          </div>

          {budgetSummary.status === 'unset' ? (
            <InnerGlassCard className="mt-4 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-[#4A433C]">
                No monthly budget configured yet. Spent this month:{' '}
                <span className="font-mono-num font-semibold text-[#1C1917]">
                  {formatAmount(budgetSummary.currentMonthSpent)}
                </span>
                .
              </p>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="min-h-[40px] px-4 py-2 rounded-full glass-btn-primary text-xs whitespace-nowrap shrink-0"
              >
                Set Monthly Budget
              </button>
            </InnerGlassCard>
          ) : (
            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <InnerGlassCard interactive className="p-3">
                  <p className="text-xs text-[#6B6257]">Budget</p>
                  <p className="mt-1 font-mono-num text-sm sm:text-base font-bold text-[#1C1917] truncate">
                    <AnimatedNumber
                      value={budgetSummary.monthlyBudget}
                      formatter={(val) =>
                        formatAmount(
                          Number.isInteger(budgetSummary.monthlyBudget)
                            ? Math.round(val)
                            : Math.round(val * 100) / 100
                        )
                      }
                    />
                  </p>
                </InnerGlassCard>
                <InnerGlassCard interactive className="p-3">
                  <p className="text-xs text-[#6B6257]">Spent</p>
                  <p className="mt-1 font-mono-num text-sm sm:text-base font-bold text-[#1C1917] truncate">
                    <AnimatedNumber
                      value={budgetSummary.currentMonthSpent}
                      formatter={(val) =>
                        formatAmount(
                          Number.isInteger(budgetSummary.currentMonthSpent)
                            ? Math.round(val)
                            : Math.round(val * 100) / 100
                        )
                      }
                    />
                  </p>
                </InnerGlassCard>
                <InnerGlassCard interactive className="p-3">
                  <p className="text-xs text-[#6B6257]">Remaining</p>
                  <p
                    className={`mt-1 font-mono-num text-sm sm:text-base font-bold truncate ${
                      budgetSummary.remainingBudget >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    <AnimatedNumber
                      value={budgetSummary.remainingBudget}
                      formatter={(val) =>
                        formatAmount(
                          Number.isInteger(budgetSummary.remainingBudget)
                            ? Math.round(val)
                            : Math.round(val * 100) / 100
                        )
                      }
                    />
                  </p>
                </InnerGlassCard>
              </div>

              <InnerGlassCard className="p-3.5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#6B6257] font-medium">Utilization</span>
                  <span className="font-mono-num font-semibold text-[#1C1917]">
                    <AnimatedNumber
                      value={budgetSummary.utilizationPct}
                      durationMs={620}
                      formatter={(val) =>
                        `${(Math.round(val * 10) / 10).toFixed(
                          Number.isInteger(budgetSummary.utilizationPct) ? 0 : 1
                        )}%`
                      }
                    />
                  </span>
                </div>
                <div className="h-3 rounded-full glass-progress-track">
                  <div
                    className={`h-full rounded-full glass-progress-fill ${budgetBarColor}`}
                    style={{ width: `${progressReady ? budgetBarWidth : 0}%` }}
                  />
                </div>
              </InnerGlassCard>

              {budgetSummary.status === 'exceeded' && (
                <InnerGlassCard
                  tone="rose"
                  className="flex items-center gap-2.5 text-xs font-medium text-[#991B1B] px-3.5 py-2.5"
                >
                  <LiquidGlassIcon icon={AlertTriangle} tone="rose" size="xs" shape="circle" />
                  <span>
                    Budget exceeded by {formatAmount(Math.abs(budgetSummary.remainingBudget))}.
                    Pause discretionary spending to recover.
                  </span>
                </InnerGlassCard>
              )}

              {budgetSummary.status === 'warning' && (
                <InnerGlassCard
                  tone="champagne"
                  className="flex items-center gap-2.5 text-xs font-medium text-[#92400E] px-3.5 py-2.5"
                >
                  <LiquidGlassIcon
                    icon={AlertTriangle}
                    tone="champagne"
                    size="xs"
                    shape="circle"
                  />
                  <span>
                    Warning: You have used {budgetSummary.utilizationPct}% of your monthly budget.
                  </span>
                </InnerGlassCard>
              )}

              {budgetSummary.status === 'healthy' && (
                <InnerGlassCard
                  tone="sage"
                  className="flex items-center gap-2.5 text-xs font-medium text-[#166534] px-3.5 py-2.5"
                >
                  <LiquidGlassIcon icon={CheckCircle2} tone="sage" size="xs" shape="circle" />
                  <span>
                    On track with {formatAmount(budgetSummary.remainingBudget)} left for the rest of
                    the month.
                  </span>
                </InnerGlassCard>
              )}
            </div>
          )}
        </OuterGlassCard>

        <OuterGlassCard className="lg:col-span-5 p-4 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                  No-Spend Streak
                </h2>
                <p className="mt-0.5 text-xs text-[#6B6257]">
                  Consecutive calendar days without expenses
                </p>
              </div>
              <LiquidGlassIcon icon={Flame} tone="coral" size="sm" shape="circle" interactive />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <InnerGlassCard interactive className="p-3">
                <p className="text-xs text-[#6B6257]">Current Streak</p>
                <p className="mt-1 font-mono-num text-xl font-bold text-[#15803D]">
                  <AnimatedNumber
                    value={streak.currentStreak}
                    durationMs={520}
                    formatter={(val) => String(Math.round(val))}
                  />{' '}
                  <span className="text-xs font-sans font-medium text-[#6B6257]">
                    {streak.currentStreak === 1 ? 'day' : 'days'}
                  </span>
                </p>
              </InnerGlassCard>
              <InnerGlassCard interactive className="p-3">
                <p className="text-xs text-[#6B6257]">Best Streak</p>
                <p className="mt-1 font-mono-num text-xl font-bold text-[#1C1917]">
                  <AnimatedNumber
                    value={streak.bestStreak}
                    durationMs={520}
                    formatter={(val) => String(Math.round(val))}
                  />{' '}
                  <span className="text-xs font-sans font-medium text-[#6B6257]">
                    {streak.bestStreak === 1 ? 'day' : 'days'}
                  </span>
                </p>
              </InnerGlassCard>
            </div>

            <InnerGlassCard className="mt-3.5 p-3">
              <p className="text-xs text-[#6B6257] mb-2 font-medium">Last 7 Days</p>
              <div className="grid grid-cols-7 gap-1.5">
                {streak.recentDays.map((day) => (
                  <InnerGlassCard
                    key={day.date}
                    tone={!day.hasExpense ? 'sage' : 'default'}
                    title={`${day.date}: ${day.hasExpense ? 'Expense logged' : 'No expenses'}`}
                    className={`py-2 px-1 text-center ${
                      !day.hasExpense ? 'text-[#15803D]' : 'text-[#6B6257]'
                    } ${day.isToday ? 'ring-1 ring-[#1C1917]/50' : ''}`}
                  >
                    <div className="text-[10px] font-medium">{day.label}</div>
                    <div className="mt-0.5 font-mono-num text-xs font-bold">{day.dayNumber}</div>
                  </InnerGlassCard>
                ))}
              </div>
            </InnerGlassCard>
          </div>

          <InnerGlassCard className="mt-3.5 px-3.5 py-2.5">
            <p className="text-xs leading-relaxed text-[#5C5349]">{streak.encouragement}</p>
          </InnerGlassCard>
        </OuterGlassCard>
      </div>

      {/* Recent Activity & Smart Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <OuterGlassCard className="lg:col-span-7 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <LiquidGlassIcon
                icon={ArrowLeftRight}
                tone="ivory"
                size="sm"
                shape="circle"
                interactive
              />
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                  Recent Activity
                </h2>
                <p className="mt-0.5 text-xs text-[#6B6257]">
                  Latest pocket money & expense entries
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="min-h-[36px] pl-3.5 pr-2 py-1.5 rounded-full glass-btn-secondary text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>View All</span>
              <LiquidGlassIcon icon={ArrowRight} tone="ivory" size="2xs" shape="circle" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <InnerGlassCard className="py-10 px-4 text-center">
              <p className="text-sm font-semibold text-[#1C1917]">No transactions recorded yet</p>
              <p className="mt-1 text-xs text-[#6B6257]">
                Add your pocket money or first expense to get started.
              </p>
              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onAddTransaction('income')}
                  className="min-h-[40px] px-4 py-2 rounded-full glass-btn-primary text-xs"
                >
                  Add Income
                </button>
                <button
                  type="button"
                  onClick={() => onAddTransaction('expense')}
                  className="min-h-[40px] px-4 py-2 rounded-full glass-btn-secondary text-xs font-semibold"
                >
                  Add Expense
                </button>
              </div>
            </InnerGlassCard>
          ) : (
            <div className="space-y-2.5">
              {recentTransactions.map((tx) => (
                <InnerGlassCard
                  key={tx.id}
                  interactive
                  onClick={() => onEditTransaction(tx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onEditTransaction(tx);
                    }
                  }}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIcon category={tx.category} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1C1917] truncate">
                        {tx.category}
                      </p>
                      <p className="text-xs text-[#6B6257] truncate">
                        {formatDisplayDate(tx.date)}
                        {tx.note ? ` · ${tx.note}` : ''}
                        {tx.isDemo ? ' · Demo' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono-num text-sm font-bold ${
                        tx.type === 'income' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatAmount(tx.amount)}
                    </p>
                    <p className="text-[11px] text-[#6B6257]">
                      {tx.type === 'income' ? 'Money In' : 'Money Out'}
                    </p>
                  </div>
                </InnerGlassCard>
              ))}
            </div>
          )}
        </OuterGlassCard>

        <OuterGlassCard className="lg:col-span-5 p-4 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <div className="flex items-center gap-2.5">
                <LiquidGlassIcon
                  icon={Sparkles}
                  tone="champagne"
                  size="sm"
                  shape="circle"
                  interactive
                />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                  Smart Insights
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('coach')}
                className="min-h-[36px] pl-3.5 pr-2 py-1.5 rounded-full glass-btn-secondary text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>Money Coach</span>
                <LiquidGlassIcon icon={ArrowRight} tone="ivory" size="2xs" shape="circle" />
              </button>
            </div>

            <div className="space-y-2.5">
              {coachTips.slice(0, 2).map((tip) => (
                <InnerGlassCard key={tip.id} interactive className="p-3.5">
                  <p className="text-xs sm:text-sm font-semibold text-[#1C1917]">{tip.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C5349]">{tip.message}</p>
                </InnerGlassCard>
              ))}

              {alerts.slice(0, 2).map((alert) => {
                const textTone =
                  alert.severity === 'danger'
                    ? 'text-[#B91C1C]'
                    : alert.severity === 'warning'
                      ? 'text-[#B45309]'
                      : alert.severity === 'success'
                        ? 'text-[#15803D]'
                        : 'text-[#1D4ED8]';
                const cardTone =
                  alert.severity === 'danger'
                    ? 'rose'
                    : alert.severity === 'warning'
                      ? 'champagne'
                      : alert.severity === 'success'
                        ? 'sage'
                        : 'default';
                return (
                  <InnerGlassCard key={alert.id} interactive tone={cardTone} className="p-3.5">
                    <p className={`text-xs font-semibold ${textTone}`}>{alert.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5C5349]">{alert.message}</p>
                  </InnerGlassCard>
                );
              })}
            </div>
          </div>
        </OuterGlassCard>
      </div>

      {/* Dynamic Savings Milestones & Achievement Badges */}
      <SavingsMilestonesCard />
    </div>
  );
}
