import {
  CheckCircle2,
  ChevronDown,
  Database,
  Gauge,
  Palette,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useFinance } from '../context/FinanceContext';
import type { CurrencyDisplay } from '../types/finance';
import { ConfirmModal } from './ConfirmModal';
import { InnerGlassCard, OuterGlassCard } from './GlassCards';
import { LiquidGlassIcon } from './LiquidGlassIcon';

export function SettingsView() {
  const {
    transactions,
    goals,
    settings,
    hasDemoData,
    updateMonthlyBudget,
    updateCurrencyDisplay,
    setTheme,
    clearDemoData,
    resetAllData,
    restoreDemoData,
    formatAmount,
  } = useFinance();

  const [budgetInput, setBudgetInput] = useState(String(settings.monthlyBudget));
  const [budgetFeedback, setBudgetFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  useEffect(() => {
    setBudgetInput(String(settings.monthlyBudget));
  }, [settings.monthlyBudget]);

  const handleSaveBudget = (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(budgetInput.trim() === '' ? '0' : budgetInput.trim());
    const res = updateMonthlyBudget(parsed);
    if (!res.ok) {
      setBudgetFeedback({ type: 'error', text: res.error ?? 'Invalid budget amount.' });
      return;
    }
    setBudgetFeedback({
      type: 'success',
      text:
        parsed > 0
          ? `Monthly budget saved as ${formatAmount(parsed)}.`
          : 'Monthly budget limit cleared.',
    });
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C1917]">
          Settings
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-[#6B6257]">
          Configure your monthly budget, warm glass tone, INR formatting, and local data
        </p>
      </div>

      {/* Monthly Budget Configuration */}
      <OuterGlassCard className="p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <LiquidGlassIcon icon={Gauge} tone="champagne" size="md" shape="circle" interactive />
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
              Monthly Spending Budget
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6B6257]">
              Receive automatic warnings at 80% utilization and when your monthly spending exceeds
              this target.
            </p>
          </div>
        </div>

        <InnerGlassCard className="mt-4 p-4">
          <form onSubmit={handleSaveBudget} noValidate className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-xs">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-mono-num text-sm text-[#6B6257]">
                ₹
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                aria-label="Monthly budget in INR"
                value={budgetInput}
                onChange={(e) => {
                  setBudgetInput(e.target.value);
                  if (budgetFeedback) setBudgetFeedback(null);
                }}
                className="w-full min-h-[44px] pl-9 pr-4 py-2.5 rounded-full glass-input font-mono-num text-base"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2.5 rounded-full glass-btn-primary text-sm whitespace-nowrap"
            >
              Save Budget
            </button>
          </form>

          {budgetFeedback && (
            <InnerGlassCard
              tone={budgetFeedback.type === 'success' ? 'sage' : 'rose'}
              className={`mt-3 inline-flex items-center gap-2 px-3 py-2 text-xs font-medium ${
                budgetFeedback.type === 'success' ? 'text-[#15803D]' : 'text-[#B91C1C]'
              }`}
            >
              <LiquidGlassIcon
                icon={CheckCircle2}
                tone={budgetFeedback.type === 'success' ? 'sage' : 'rose'}
                size="2xs"
                shape="circle"
              />
              <span>{budgetFeedback.text}</span>
            </InnerGlassCard>
          )}
        </InnerGlassCard>
      </OuterGlassCard>

      {/* Glass Tone & Currency Display */}
      <OuterGlassCard className="p-5 sm:p-6 space-y-5">
        <div className="flex items-start gap-3.5">
          <LiquidGlassIcon icon={Palette} tone="ivory" size="md" shape="circle" interactive />
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
              Appearance & Currency Display
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6B6257]">
              Choose your preferred cream backdrop tone and Indian Rupee (INR) number formatting.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InnerGlassCard className="p-3.5">
            <span className="block text-xs font-medium text-[#5C5349] mb-2">
              Glass Backdrop Tone
            </span>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full glass-subsurface">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`min-h-[42px] px-3 rounded-full text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-150 ${
                  settings.theme === 'dark'
                    ? 'glass-pill-active'
                    : 'text-[#5C5349] hover:text-[#1C1917] hover:bg-white/35'
                }`}
              >
                <LiquidGlassIcon icon={Palette} tone="champagne" size="xs" shape="circle" />
                <span>Warm Sand</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`min-h-[42px] px-3 rounded-full text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-150 ${
                  settings.theme === 'light'
                    ? 'glass-pill-active'
                    : 'text-[#5C5349] hover:text-[#1C1917] hover:bg-white/35'
                }`}
              >
                <LiquidGlassIcon icon={Sun} tone="ivory" size="xs" shape="circle" />
                <span>Soft Ivory</span>
              </button>
            </div>
          </InnerGlassCard>

          <InnerGlassCard className="p-3.5">
            <label
              htmlFor="currency-display-select"
              className="block text-xs font-medium text-[#5C5349] mb-2"
            >
              Currency Display (Primary: INR)
            </label>
            <div className="relative">
              <select
                id="currency-display-select"
                value={settings.currencyDisplay}
                onChange={(e) => updateCurrencyDisplay(e.target.value as CurrencyDisplay)}
                className="w-full min-h-[46px] appearance-none pl-4 pr-11 py-2.5 rounded-full glass-input text-sm"
              >
                <option value="INR_IN" className="bg-[#FBF7F0] text-[#1C1917]">
                  Indian Rupee Symbol · Indian Grouping (₹1,00,000)
                </option>
                <option value="INR_INTL" className="bg-[#FBF7F0] text-[#1C1917]">
                  Indian Rupee Symbol · Standard Grouping (₹100,000)
                </option>
                <option value="INR_CODE" className="bg-[#FBF7F0] text-[#1C1917]">
                  INR Code Prefix (INR 1,00,000)
                </option>
              </select>
              <LiquidGlassIcon
                icon={ChevronDown}
                tone="ivory"
                size="2xs"
                shape="circle"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
              />
            </div>
          </InnerGlassCard>
        </div>
      </OuterGlassCard>

      {/* Data Management */}
      <OuterGlassCard className="p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <LiquidGlassIcon icon={Database} tone="coral" size="md" shape="circle" interactive />
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
              Data Management
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6B6257]">
              Manage local records and Kabir&apos;s starter demo entries
            </p>
          </div>
        </div>

        <InnerGlassCard className="mt-4 p-4 space-y-4">
          <p className="text-xs sm:text-sm text-[#5C5349]">
            Currently storing{' '}
            <span className="font-mono-num font-semibold text-[#1C1917]">
              {transactions.length}
            </span>{' '}
            {transactions.length === 1 ? 'transaction' : 'transactions'} and{' '}
            <span className="font-mono-num font-semibold text-[#1C1917]">{goals.length}</span>{' '}
            savings {goals.length === 1 ? 'goal' : 'goals'} in LocalStorage.
          </p>

          <div className="flex flex-wrap gap-3">
            {hasDemoData && (
              <button
                type="button"
                onClick={() => setConfirmClearDemo(true)}
                className="min-h-[44px] pl-3 pr-4.5 py-2.5 rounded-full glass-btn-secondary text-[#B45309] text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
              >
                <LiquidGlassIcon icon={Trash2} tone="champagne" size="2xs" shape="circle" />
                <span>Clear Demo Data</span>
              </button>
            )}

            {transactions.length === 0 && goals.length === 0 && (
              <button
                type="button"
                onClick={restoreDemoData}
                className="min-h-[44px] pl-3 pr-4.5 py-2.5 rounded-full glass-btn-secondary text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
              >
                <LiquidGlassIcon icon={RotateCcw} tone="ivory" size="2xs" shape="circle" />
                <span>Load Kabir Demo Data</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setConfirmResetAll(true)}
              className="min-h-[44px] pl-3 pr-4.5 py-2.5 rounded-full glass-btn-danger text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <LiquidGlassIcon icon={Trash2} tone="rose" size="2xs" shape="circle" />
              <span>Reset Application Data</span>
            </button>
          </div>
        </InnerGlassCard>
      </OuterGlassCard>

      {/* Privacy Information */}
      <OuterGlassCard className="p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <LiquidGlassIcon icon={ShieldCheck} tone="sage" size="md" shape="circle" interactive />
          <div className="flex-1">
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
              Privacy & Local-Only Guarantee
            </h2>
            <InnerGlassCard tone="sage" className="mt-3 p-3.5">
              <p className="text-xs sm:text-sm leading-relaxed text-[#4A433C]">
                Your transactions, savings goals, budget limits, and Money Coach chat history stay
                100% inside your device&apos;s LocalStorage. All financial calculations, insights,
                alerts, and Money Coach guidance run locally inside your browser with no external
                server, account login, or data uploads.
              </p>
            </InnerGlassCard>
          </div>
        </div>
      </OuterGlassCard>

      <ConfirmModal
        open={confirmClearDemo}
        title="Clear Kabir's Demo Data?"
        description="This removes only the preloaded sample demo transactions and demo goal while keeping any transactions or goals you created."
        confirmLabel="Clear Demo Data"
        tone="warning"
        onConfirm={() => {
          clearDemoData();
          setConfirmClearDemo(false);
        }}
        onCancel={() => setConfirmClearDemo(false)}
      />

      <ConfirmModal
        open={confirmResetAll}
        title="Reset All Application Data?"
        description="This permanently erases all transactions, all savings goals, and resets your monthly budget to zero. This action cannot be undone."
        confirmLabel="Reset Everything"
        tone="danger"
        onConfirm={() => {
          resetAllData();
          setConfirmResetAll(false);
        }}
        onCancel={() => setConfirmResetAll(false)}
      />
    </div>
  );
}
