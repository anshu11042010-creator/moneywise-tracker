import { ChevronDown, Pencil, Plus, Receipt, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type Transaction,
  type TransactionType,
} from '../types/finance';
import { CategoryIcon } from '../utils/categoryIcons';
import {
  formatDisplayDate,
  getStartOfWeekLocal,
  getTodayLocalDate,
  isDateInRange,
} from '../utils/date';
import { computePeriodSummary } from '../utils/financeEngine';
import { ConfirmModal } from './ConfirmModal';
import { InnerGlassCard, OuterGlassCard } from './GlassCards';
import { LiquidGlassIcon } from './LiquidGlassIcon';

interface TransactionsViewProps {
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

export function TransactionsView({
  onAddTransaction,
  onEditTransaction,
}: TransactionsViewProps) {
  const { transactions, deleteTransaction, clearAllTransactions, formatAmount } = useFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateMode, setDateMode] = useState<'all' | 'week' | 'specific'>('all');
  const [specificDate, setSpecificDate] = useState<string>(getTodayLocalDate());

  const [pendingDelete, setPendingDelete] = useState<Transaction | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const allCategoryOptions = useMemo(() => {
    if (typeFilter === 'income') return [...INCOME_CATEGORIES];
    if (typeFilter === 'expense') return [...EXPENSE_CATEGORIES];
    return [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];
  }, [typeFilter]);

  const filteredTransactions = useMemo(() => {
    const today = getTodayLocalDate();
    const weekStart = getStartOfWeekLocal(today);
    const q = searchQuery.trim().toLowerCase();

    return [...transactions]
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (dateMode === 'week' && !isDateInRange(tx.date, weekStart, today)) return false;
        if (dateMode === 'specific' && specificDate && tx.date !== specificDate) return false;
        if (q) {
          const matchCat = tx.category.toLowerCase().includes(q);
          const matchNote = tx.note.toLowerCase().includes(q);
          if (!matchCat && !matchNote) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [transactions, typeFilter, categoryFilter, dateMode, specificDate, searchQuery]);

  const filteredTotals = useMemo(() => {
    const summary = computePeriodSummary(filteredTransactions);
    return { income: summary.income, expense: summary.expenses, net: summary.net };
  }, [filteredTransactions]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    dateMode !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setDateMode('all');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C1917]">
          Transactions
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-[#6B6257]">
          Search, filter, and manage every income and expense entry
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <OuterGlassCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <LiquidGlassIcon
              icon={Search}
              tone="ivory"
              size="xs"
              shape="circle"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by category or note..."
              aria-label="Search transactions"
              className="w-full min-h-[44px] pl-11 pr-4 py-2 rounded-full glass-input text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAddTransaction}
              className="min-h-[44px] pl-2.5 pr-4 py-2 rounded-full glass-btn-primary text-xs sm:text-sm flex items-center gap-2 whitespace-nowrap"
            >
              <LiquidGlassIcon icon={Plus} tone="sage" size="xs" shape="circle" />
              <span>Add Transaction</span>
            </button>

            {transactions.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="min-h-[44px] px-4 py-2 rounded-full glass-btn-danger text-xs sm:text-sm font-semibold whitespace-nowrap"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Type Filter */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-full glass-subsurface">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'income', label: 'Money In' },
                { id: 'expense', label: 'Money Out' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTypeFilter(opt.id);
                  setCategoryFilter('all');
                }}
                className={`min-h-[36px] px-2 rounded-full text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                  typeFilter === opt.id
                    ? 'glass-pill-active'
                    : 'text-[#5C5349] hover:text-[#1C1917] hover:bg-white/35'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Category Filter */}
          <div className="relative">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full min-h-[44px] appearance-none pl-4 pr-11 py-2 rounded-full glass-input text-xs sm:text-sm"
            >
              <option value="all" className="bg-[#FBF7F0] text-[#1C1917]">
                All Categories
              </option>
              {allCategoryOptions.map((cat) => (
                <option key={cat} value={cat} className="bg-[#FBF7F0] text-[#1C1917]">
                  {cat}
                </option>
              ))}
            </select>
            <LiquidGlassIcon
              icon={ChevronDown}
              tone="ivory"
              size="2xs"
              shape="circle"
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
            />
          </div>

          {/* Date Range Mode */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-full glass-subsurface">
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: 'week', label: 'This Week' },
                { id: 'specific', label: 'By Date' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateMode(opt.id)}
                className={`min-h-[36px] px-2 rounded-full text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                  dateMode === opt.id
                    ? 'glass-pill-active'
                    : 'text-[#5C5349] hover:text-[#1C1917] hover:bg-white/35'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Specific Date Picker or Clear Filters */}
          {dateMode === 'specific' ? (
            <input
              type="date"
              aria-label="Filter by specific date"
              value={specificDate}
              onChange={(e) => setSpecificDate(e.target.value)}
              className="min-h-[44px] px-4 py-2 rounded-full glass-input text-xs sm:text-sm"
            />
          ) : (
            <div className="flex items-center justify-between sm:justify-end">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[44px] pl-3 pr-4 py-2 rounded-full glass-btn-secondary text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
                >
                  <LiquidGlassIcon icon={X} tone="ivory" size="2xs" shape="circle" />
                  <span>Reset Filters</span>
                </button>
              ) : (
                <span className="text-xs text-[#6B6257] px-2">Sorted newest first</span>
              )}
            </div>
          )}
        </div>

        {/* Filtered Summary Strip */}
        <InnerGlassCard className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5349]">
          <span>
            Showing{' '}
            <strong className="font-mono-num text-[#1C1917]">
              {filteredTransactions.length}
            </strong>{' '}
            of <strong className="font-mono-num text-[#1C1917]">{transactions.length}</strong>{' '}
            {transactions.length === 1 ? 'transaction' : 'transactions'}
          </span>
          <div className="flex flex-wrap items-center gap-3 font-mono-num">
            <span className="text-[#15803D] font-semibold">
              In: {formatAmount(filteredTotals.income)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#B91C1C] font-semibold">
              Out: {formatAmount(filteredTotals.expense)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-bold text-[#1C1917]">
              Net: {formatAmount(filteredTotals.net)}
            </span>
          </div>
        </InnerGlassCard>
      </OuterGlassCard>

      {/* Transaction List */}
      <OuterGlassCard className="p-3 sm:p-4">
        {filteredTransactions.length === 0 ? (
          <InnerGlassCard className="py-14 px-6 text-center">
            <LiquidGlassIcon
              icon={Receipt}
              tone="ivory"
              size="lg"
              shape="circle"
              className="mx-auto mb-3.5"
            />
            <p className="text-base font-semibold text-[#1C1917]">
              {transactions.length === 0
                ? 'Your transaction history is empty'
                : 'No matching transactions'}
            </p>
            <p className="mt-1.5 text-sm text-[#6B6257]">
              {transactions.length === 0
                ? 'Start logging your pocket money and daily expenses.'
                : 'Try adjusting your search keywords, category, or date filter.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {transactions.length === 0 ? (
                <button
                  type="button"
                  onClick={onAddTransaction}
                  className="min-h-[44px] px-5 py-2.5 rounded-full glass-btn-primary text-sm"
                >
                  Log First Entry
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="min-h-[44px] px-5 py-2.5 rounded-full glass-btn-secondary text-sm font-semibold"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </InnerGlassCard>
        ) : (
          <div className="space-y-2.5">
            {filteredTransactions.map((tx) => (
              <InnerGlassCard
                key={tx.id}
                interactive
                className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <CategoryIcon category={tx.category} />
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-semibold text-[#1C1917] truncate">
                      {tx.category}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B6257] truncate">
                      <span>{formatDisplayDate(tx.date)}</span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          tx.type === 'income'
                            ? 'text-[#15803D] font-medium'
                            : 'text-[#B91C1C] font-medium'
                        }
                      >
                        {tx.type === 'income' ? 'Money In' : 'Money Out'}
                      </span>
                      {tx.note && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>{tx.note}</span>
                        </>
                      )}
                      {tx.isDemo && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>Demo</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <span
                    className={`font-mono-num text-sm sm:text-base font-bold ${
                      tx.type === 'income' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatAmount(tx.amount)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label={`Edit ${tx.category} transaction`}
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
                      onClick={() => setPendingDelete(tx)}
                      aria-label={`Delete ${tx.category} transaction`}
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
              </InnerGlassCard>
            ))}
          </div>
        )}
      </OuterGlassCard>

      <ConfirmModal
        open={pendingDelete !== null}
        title="Delete Transaction?"
        description={
          pendingDelete
            ? `Remove this ${pendingDelete.category} entry of ${formatAmount(
                pendingDelete.amount
              )} on ${formatDisplayDate(pendingDelete.date)}? Balances and analytics will update immediately.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (pendingDelete) deleteTransaction(pendingDelete.id);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmModal
        open={confirmClearAll}
        title="Clear All Transactions?"
        description="This will permanently remove all recorded income and expense transactions from this browser. This action cannot be undone."
        confirmLabel="Clear All"
        onConfirm={() => {
          clearAllTransactions();
          setConfirmClearAll(false);
        }}
        onCancel={() => setConfirmClearAll(false)}
      />
    </div>
  );
}
