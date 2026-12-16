import {
  Activity,
  BarChart3,
  Calendar,
  CalendarDays,
  PieChart as PieChartIcon,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinance } from '../context/FinanceContext';
import { AnimatedNumber } from './AnimatedNumber';
import { InnerGlassCard, OuterGlassCard } from './GlassCards';
import { LiquidGlassIcon } from './LiquidGlassIcon';

const PIE_COLORS = [
  '#D96B43',
  '#1C1917',
  '#EAB308',
  '#3B82F6',
  '#15803D',
  '#A855F7',
  '#EC4899',
  '#78716C',
];

const CREAM_TOOLTIP_CONTENT_STYLE = {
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

export function AnalyticsView() {
  const { transactions, analytics, formatAmount } = useFinance();

  const gridStroke = 'rgba(28, 25, 23, 0.08)';
  const axisTickColor = '#6B6257';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C1917]">
          Analytics
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-[#6B6257]">
          Compare monthly inflows, spending categories, daily velocity, and net balance growth
        </p>
      </div>

      {transactions.length === 0 ? (
        <OuterGlassCard className="py-16 px-6 text-center">
          <LiquidGlassIcon
            icon={BarChart3}
            tone="ivory"
            size="lg"
            shape="circle"
            className="mx-auto mb-4"
          />
          <h2 className="font-display text-lg font-bold text-[#1C1917]">
            No transaction data to analyze yet
          </h2>
          <p className="mt-1.5 text-sm text-[#6B6257] max-w-md mx-auto">
            Add income and expense entries to generate interactive charts and weekly/monthly
            reports.
          </p>
        </OuterGlassCard>
      ) : (
        <>
          {/* Weekly & Monthly Financial Summaries */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            <OuterGlassCard className="p-4 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <LiquidGlassIcon
                    icon={CalendarDays}
                    tone="ivory"
                    size="sm"
                    shape="circle"
                    interactive
                  />
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                    Weekly Financial Summary
                  </h2>
                </div>
                <InnerGlassCard className="px-2.5 py-1 text-xs font-medium text-[#6B6257]">
                  {analytics.weeklySummary.count}{' '}
                  {analytics.weeklySummary.count === 1 ? 'entry' : 'entries'}
                </InnerGlassCard>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <InnerGlassCard interactive className="p-3.5">
                  <p className="text-xs text-[#6B6257]">Income</p>
                  <p className="mt-1 font-mono-num text-sm sm:text-lg font-bold text-[#15803D] truncate">
                    <AnimatedNumber
                      value={analytics.weeklySummary.income}
                      formatter={(val) =>
                        formatAmount(
                          Number.isInteger(analytics.weeklySummary.income)
                            ? Math.round(val)
                            : Math.round(val * 100) / 100
                        )
                      }
                    />
                  </p>
                </InnerGlassCard>
                <InnerGlassCard interactive className="p-3.5">
                  <p className="text-xs text-[#6B6257]">Expenses</p>
                  <p className="mt-1 font-mono-num text-sm sm:text-lg font-bold text-[#B91C1C] truncate">
                    <AnimatedNumber
                      value={analytics.weeklySummary.expenses}
                      formatter={(val) =>
                        formatAmount(
                          Number.isInteger(analytics.weeklySummary.expenses)
                            ? Math.round(val)
                            : Math.round(val * 100) / 100
                        )
                      }
                    />
                  </p>
                </InnerGlassCard>
                <InnerGlassCard interactive className="p-3.5">
                  <p className="text-xs text-[#6B6257]">Net</p>
                  <p className="mt-1 font-mono-num text-sm sm:text-lg font-bold text-[#1C1917] truncate">
                    <AnimatedNumber
                      value={analytics.weeklySummary.net}
                      formatter={(val) =>
                        formatAmount(
                          Number.isInteger(analytics.weeklySummary.net)
                            ? Math.round(val)
                            : Math.round(val * 100) / 100
                        )
                      }
                    />
                  </p>
                </InnerGlassCard>
              </div>
              <InnerGlassCard className="mt-3 px-3.5 py-2">
                <p className="text-xs text-[#5C5349]">
                  {analytics.weeklySummary.topCategory
                    ? `Highest weekly spend category: ${analytics.weeklySummary.topCategory}`
                    : 'No expenses recorded this week.'}
                </p>
              </InnerGlassCard>
            </OuterGlassCard>

            <OuterGlassCard className="p-4 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <LiquidGlassIcon
                    icon={Calendar}
                    tone="champagne"
                    size="sm"
                    shape="circle"
                    interactive
                  />
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                    Monthly Financial Summary
                  </h2>
                </div>
                <InnerGlassCard className="px-2.5 py-1 text-xs font-medium text-[#6B6257]">
                  {analytics.monthlySummary.count}{' '}
                  {analytics.monthlySummary.count === 1 ? 'entry' : 'entries'}
                </InnerGlassCard>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <InnerGlassCard interactive className="p-3.5">
                  <p className="text-xs text-[#6B6257]">Income</p>
                  <p className="mt-1 font-mono-num text-sm sm:text-lg font-bold text-[#15803D] truncate">
                    <AnimatedNumber
                      value={analytics.monthlySummary.income}
                      formatter={(val) =>
                        formatAmount(
                          Number.isInteger(analytics.monthlySummary.income)
                            ? Math.round(val)
                            : Math.round(val * 100) / 100
                        )
                      }
                    />
                  </p>
                </InnerGlassCard>
                <InnerGlassCard interactive className="p-3.5">
                  <p className="text-xs text-[#6B6257]">Expenses</p>
                  <p className="mt-1 font-mono-num text-sm sm:text-lg font-bold text-[#B91C1C] truncate">
                    <AnimatedNumber
                      value={analytics.monthlySummary.expenses}
                      formatter={(val) =>
                        formatAmount(
                          Number.isInteger(analytics.monthlySummary.expenses)
                            ? Math.round(val)
                            : Math.round(val * 100) / 100
                        )
                      }
                    />
                  </p>
                </InnerGlassCard>
                <InnerGlassCard interactive className="p-3.5">
                  <p className="text-xs text-[#6B6257]">Savings Rate</p>
                  <p className="mt-1 font-mono-num text-sm sm:text-lg font-bold text-[#D96B43] truncate">
                    <AnimatedNumber
                      value={analytics.monthlySummary.savingsRatePct}
                      formatter={(val) =>
                        `${(Math.round(val * 10) / 10).toFixed(
                          Number.isInteger(analytics.monthlySummary.savingsRatePct) ? 0 : 1
                        )}%`
                      }
                    />
                  </p>
                </InnerGlassCard>
              </div>
              <InnerGlassCard className="mt-3 px-3.5 py-2">
                <p className="text-xs text-[#5C5349]">
                  Monthly net cashflow:{' '}
                  <span className="font-mono-num font-semibold text-[#1C1917]">
                    {formatAmount(analytics.monthlySummary.net)}
                  </span>
                </p>
              </InnerGlassCard>
            </OuterGlassCard>
          </div>

          {/* Chart Row 1: Income vs Expense & Expense Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
            <OuterGlassCard className="lg:col-span-7 p-4 sm:p-6">
              <div className="flex items-center gap-3 mb-4">
                <LiquidGlassIcon
                  icon={BarChart3}
                  tone="coral"
                  size="sm"
                  shape="circle"
                  interactive
                />
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                    Income vs. Expenses
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B6257]">
                    Monthly comparison across recorded months
                  </p>
                </div>
              </div>
              <InnerGlassCard className="h-72 w-full p-2.5">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.incomeVsExpenseByMonth}
                    margin={{ top: 8, right: 8, left: -10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="month"
                      tick={{ fill: axisTickColor, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${v}`}
                    />
                    <Tooltip
                      cursor={false}
                      wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                      contentStyle={CREAM_TOOLTIP_CONTENT_STYLE}
                      labelStyle={CREAM_TOOLTIP_LABEL_STYLE}
                      itemStyle={CREAM_TOOLTIP_ITEM_STYLE}
                      formatter={(val, name) => [
                        formatAmount(Number(val)),
                        name === 'income' ? 'Money In' : 'Money Out',
                      ]}
                    />
                    <Legend
                      formatter={(value) => (value === 'income' ? 'Money In' : 'Money Out')}
                      wrapperStyle={{ fontSize: '12px', color: '#4A433C' }}
                    />
                    <Bar
                      dataKey="income"
                      fill="#D96B43"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={44}
                      isAnimationActive
                      animationBegin={80}
                      animationDuration={780}
                      animationEasing="ease-out"
                    />
                    <Bar
                      dataKey="expense"
                      fill="#1C1917"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={44}
                      isAnimationActive
                      animationBegin={180}
                      animationDuration={780}
                      animationEasing="ease-out"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </InnerGlassCard>
            </OuterGlassCard>

            <OuterGlassCard className="lg:col-span-5 p-4 sm:p-6">
              <div className="flex items-center gap-3 mb-4">
                <LiquidGlassIcon
                  icon={PieChartIcon}
                  tone="champagne"
                  size="sm"
                  shape="circle"
                  interactive
                />
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                    Expense Category Breakdown
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B6257]">
                    Percentage share by spending category
                  </p>
                </div>
              </div>
              {analytics.categoryBreakdown.length === 0 ? (
                <InnerGlassCard className="h-64 flex items-center justify-center text-sm text-[#6B6257]">
                  No expenses recorded yet.
                </InnerGlassCard>
              ) : (
                <div className="space-y-3.5">
                  <InnerGlassCard className="h-52 w-full p-2.5">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.categoryBreakdown}
                          dataKey="amount"
                          nameKey="category"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={3}
                          stroke="transparent"
                          isAnimationActive
                          animationBegin={120}
                          animationDuration={820}
                          animationEasing="ease-out"
                        >
                          {analytics.categoryBreakdown.map((entry, idx) => (
                            <Cell
                              key={entry.category}
                              fill={PIE_COLORS[idx % PIE_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                          contentStyle={CREAM_TOOLTIP_CONTENT_STYLE}
                          labelStyle={CREAM_TOOLTIP_LABEL_STYLE}
                          itemStyle={CREAM_TOOLTIP_ITEM_STYLE}
                          formatter={(val) => [formatAmount(Number(val)), 'Spent']}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </InnerGlassCard>
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {analytics.categoryBreakdown.map((item, idx) => (
                      <InnerGlassCard
                        key={item.category}
                        interactive
                        className="px-3 py-2 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                          />
                          <span className="text-[#2B2622] font-medium truncate">
                            {item.category}
                          </span>
                        </div>
                        <span className="font-mono-num text-[#1C1917] font-semibold shrink-0">
                          {formatAmount(item.amount)} ({item.sharePct}%)
                        </span>
                      </InnerGlassCard>
                    ))}
                  </div>
                </div>
              )}
            </OuterGlassCard>
          </div>

          {/* Chart Row 2: Monthly Spending Velocity & Savings Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            <OuterGlassCard className="p-4 sm:p-6">
              <div className="flex items-center gap-3 mb-4">
                <LiquidGlassIcon
                  icon={Activity}
                  tone="coral"
                  size="sm"
                  shape="circle"
                  interactive
                />
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                    Daily Spending Pattern (Last 14 Days)
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B6257]">
                    Spot high-spend days vs. zero-spend days
                  </p>
                </div>
              </div>
              <InnerGlassCard className="h-64 w-full p-2.5">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics.monthlySpendingTrend}
                    margin={{ top: 8, right: 8, left: -10, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="spendAreaV2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#D96B43" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#D96B43" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${v}`}
                    />
                    <Tooltip
                      cursor={{ stroke: 'rgba(28, 25, 23, 0.22)', strokeWidth: 1 }}
                      wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                      contentStyle={CREAM_TOOLTIP_CONTENT_STYLE}
                      labelStyle={CREAM_TOOLTIP_LABEL_STYLE}
                      itemStyle={CREAM_TOOLTIP_ITEM_STYLE}
                      formatter={(val) => [formatAmount(Number(val)), 'Daily Spend']}
                    />
                    <Area
                      type="monotone"
                      dataKey="spent"
                      stroke="#D96B43"
                      strokeWidth={2.5}
                      fill="url(#spendAreaV2)"
                      isAnimationActive
                      animationBegin={120}
                      animationDuration={900}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </InnerGlassCard>
            </OuterGlassCard>

            <OuterGlassCard className="p-4 sm:p-6">
              <div className="flex items-center gap-3 mb-4">
                <LiquidGlassIcon
                  icon={TrendingUp}
                  tone="sage"
                  size="sm"
                  shape="circle"
                  interactive
                />
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
                    Savings & Balance Trend
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B6257]">
                    Cumulative net balance progression across activity dates
                  </p>
                </div>
              </div>
              <InnerGlassCard className="h-64 w-full p-2.5">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={analytics.savingsTrend}
                    margin={{ top: 8, right: 8, left: -10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${v}`}
                    />
                    <Tooltip
                      cursor={{ stroke: 'rgba(28, 25, 23, 0.22)', strokeWidth: 1 }}
                      wrapperStyle={{ outline: 'none', pointerEvents: 'none' }}
                      contentStyle={CREAM_TOOLTIP_CONTENT_STYLE}
                      labelStyle={CREAM_TOOLTIP_LABEL_STYLE}
                      itemStyle={CREAM_TOOLTIP_ITEM_STYLE}
                      formatter={(val, name) => [
                        formatAmount(Number(val)),
                        name === 'balance' ? 'Net Balance' : 'Total Goal Target',
                      ]}
                    />
                    <Legend
                      formatter={(value) =>
                        value === 'balance' ? 'Net Balance' : 'Total Goal Target'
                      }
                      wrapperStyle={{ fontSize: '12px', color: '#4A433C' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="balance"
                      stroke="#15803D"
                      strokeWidth={2.5}
                      isAnimationActive
                      animationBegin={100}
                      animationDuration={920}
                      animationEasing="ease-out"
                      dot={{ r: 4, fill: '#15803D', stroke: '#FAF6EF', strokeWidth: 1.5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="allocatedTarget"
                      stroke="#1C1917"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      isAnimationActive
                      animationBegin={220}
                      animationDuration={920}
                      animationEasing="ease-out"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </InnerGlassCard>
            </OuterGlassCard>
          </div>
        </>
      )}
    </div>
  );
}
