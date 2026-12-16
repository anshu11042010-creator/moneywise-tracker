import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  LayoutDashboard,
  Plus,
  Settings,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import type { NavTab } from '../types/finance';
import { LiquidGlassIcon } from './LiquidGlassIcon';

interface NavItem {
  id: NavTab;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', mobileLabel: 'History', icon: ArrowLeftRight },
  { id: 'goals', label: 'Savings Goals', mobileLabel: 'Goals', icon: Target },
  { id: 'analytics', label: 'Analytics', mobileLabel: 'Charts', icon: BarChart3 },
  { id: 'coach', label: 'Money Coach', mobileLabel: 'Coach', icon: Sparkles },
  { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenNewTransaction: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  onOpenNewTransaction,
  children,
}: AppShellProps) {
  const { settings, alerts, coachTips, storageWarning } = useFinance();
  const [hoveredNavId, setHoveredNavId] = useState<NavTab | null>(null);

  const warmToneClass =
    settings.theme === 'light'
      ? 'from-[#C9BCB0] via-[#D8C9BB] to-[#B5A189]'
      : 'from-[#B8A48D] via-[#C7B59F] to-[#957F64]';

  const topTip = coachTips[0]?.title ?? 'Open Money Coach for personalized insights';

  return (
    <div
      className={`relative min-h-screen bg-gradient-to-br ${warmToneClass} text-[#1C1917] flex flex-col overflow-x-clip`}
    >
      {/* Warm sunlit interior depth & soft architectural shadow behind translucent glass */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-28 left-[18%] w-[640px] h-[440px] rounded-full bg-[#FFF7EA]/75 blur-[95px]" />
        <div className="absolute top-[16%] -left-28 w-[360px] h-[540px] rounded-full bg-[#5C4734]/34 blur-[90px]" />
        <div className="absolute top-[22%] right-[14%] w-[480px] h-[460px] rounded-full bg-[#F7E8D2]/55 blur-[105px]" />
        <div className="absolute -bottom-36 left-[28%] w-[560px] h-[420px] rounded-full bg-[#7A6148]/30 blur-[110px]" />
        <div className="absolute -bottom-24 -right-20 w-[440px] h-[440px] rounded-full bg-[#5A4532]/36 blur-[100px]" />
      </div>

      {/* Outer Centered Frame matching Glassy Dashboard V2 */}
      <div className="relative z-10 flex-1 w-full max-w-[1380px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5 pb-20 lg:pb-8 flex flex-col gap-4">
        {/* Top Floating Header Bar */}
        <header className="flex items-center justify-between gap-3">
          {/* Left: Brand / Welcome Pill */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="glass-dock rounded-full pl-1.5 pr-4 py-1.5 flex items-center gap-2.5 transition-transform duration-150 hover:scale-[1.01] shrink-0"
          >
            <LiquidGlassIcon icon={Wallet} tone="charcoal" size="sm" shape="circle" />
            <span className="font-display text-xs sm:text-sm font-semibold text-[#1C1917] whitespace-nowrap">
              MoneyWise
            </span>
          </button>

          {/* Center: Live Coach Insight Bar (Desktop & Tablet) */}
          <button
            type="button"
            onClick={() => onSelectTab('coach')}
            className="hidden md:flex items-center gap-2.5 glass-dock rounded-full pl-2 pr-4 py-1.5 max-w-md flex-1 justify-start text-xs text-[#4A433C] hover:bg-white/85 transition-all duration-150 truncate"
            title="View Money Coach insights"
          >
            <LiquidGlassIcon icon={Sparkles} tone="champagne" size="xs" shape="circle" />
            <span className="truncate">{topTip}</span>
          </button>

          {/* Right: Alerts Shortcut + Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onSelectTab('coach')}
              aria-label={`View ${alerts.length} smart financial alerts`}
              className="relative rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/40 shrink-0"
            >
              <LiquidGlassIcon icon={Bell} tone="ivory" size="md" shape="circle" interactive />
              {alerts.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D96B43] text-white border border-white/85 shadow-sm font-mono-num text-[10px] font-bold flex items-center justify-center z-20">
                  {alerts.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenNewTransaction}
              className="min-h-[40px] pl-2 pr-3.5 sm:pr-4 py-1.5 rounded-full glass-btn-primary text-xs sm:text-sm flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <LiquidGlassIcon icon={Plus} tone="sage" size="xs" shape="circle" />
              <span>Add Entry</span>
            </button>
          </div>
        </header>

        {/* Storage fallback warning if browser blocks LocalStorage */}
        {storageWarning && (
          <div className="px-4 py-3 rounded-2xl bg-[#FEF3C7]/60 backdrop-blur-xl border border-white/85 shadow-[0_8px_24px_rgba(58,42,26,0.08),inset_0_1px_0_rgba(255,255,255,0.9)] text-[#92400E] text-xs font-medium">
            {storageWarning}
          </div>
        )}

        {/* Main Workspace Row: Floating Left Vertical Sidebar + Main Glass Window */}
        <div className="flex items-start gap-4 lg:gap-5 flex-1 min-w-0 overflow-visible">
          {/* Narrow Floating Vertical Sidebar (Desktop) */}
          <aside
            aria-label="Primary navigation"
            onMouseLeave={() => setHoveredNavId(null)}
            className="hidden lg:flex flex-col items-center gap-2 glass-dock rounded-full p-2 sticky top-6 shrink-0 z-50 overflow-visible"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const showTooltip = hoveredNavId === item.id;
              return (
                <div key={item.id} className="relative overflow-visible">
                  <button
                    type="button"
                    onMouseEnter={() => setHoveredNavId(item.id)}
                    onMouseLeave={() =>
                      setHoveredNavId((curr) => (curr === item.id ? null : curr))
                    }
                    onClick={(e) => {
                      setHoveredNavId(null);
                      e.currentTarget.blur();
                      onSelectTab(item.id);
                    }}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    className={`w-11 h-11 rounded-full glass-icon-3d glass-icon-interactive flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/40 ${
                      active
                        ? 'glass-icon-charcoal glass-icon-active-glow'
                        : 'glass-icon-ivory hover:ring-1 hover:ring-white/90'
                    }`}
                  >
                    <Icon className="relative z-10 w-4.5 h-4.5 stroke-[2]" />
                  </button>
                  <span
                    role="tooltip"
                    aria-hidden={!showTooltip}
                    className="pointer-events-none absolute left-[calc(100%+14px)] top-1/2 -translate-y-1/2 z-[90]"
                  >
                    <span
                      data-visible={showTooltip ? 'true' : 'false'}
                      className="glass-nav-tooltip text-xs font-semibold tracking-[0.01em] whitespace-nowrap"
                    >
                      <span
                        aria-hidden="true"
                        className={`relative z-10 w-2 h-2 rounded-full border border-white/90 shadow-xs ${
                          active
                            ? 'bg-gradient-to-br from-[#34D399] to-[#15803D] shadow-[0_0_8px_rgba(21,128,61,0.45)]'
                            : 'bg-gradient-to-br from-[#FDE68A] to-[#C8963E] shadow-[0_0_8px_rgba(200,150,62,0.4)]'
                        }`}
                      />
                      <span className="relative z-10">{item.label}</span>
                    </span>
                  </span>
                </div>
              );
            })}
          </aside>

          {/* Main Outer Frosted Cream Glass Application Container */}
          <main className="glass-surface relative z-10 flex-1 min-w-0 rounded-[26px] sm:rounded-[30px] p-4 sm:p-6 lg:p-7">
            <div>{children}</div>
          </main>
        </div>

        {/* Desktop Floating Bottom Pill Navigation (matching Glassy Dashboard V2) */}
        <div className="hidden lg:flex justify-center pt-1">
          <nav
            aria-label="Bottom quick navigation"
            className="glass-dock rounded-full p-1.5 inline-flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 active:scale-[0.97] whitespace-nowrap ${
                    active
                      ? 'glass-pill-active'
                      : 'text-[#574F46] hover:text-[#1C1917] hover:bg-white/45'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onOpenNewTransaction}
              aria-label="Add new transaction"
              className="rounded-full ml-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C1917]/40 active:scale-[0.95] transition-transform duration-100"
            >
              <LiquidGlassIcon icon={Plus} tone="ivory" size="sm" shape="circle" interactive />
            </button>
          </nav>
        </div>
      </div>

      {/* Mobile Floating Cream Glass Bottom Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[62px] glass-dock rounded-none border-t border-white/80 grid grid-cols-6 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] h-full flex flex-col items-center justify-center gap-1 px-1 transition-all duration-150 active:scale-[0.95] ${
                active ? 'text-[#1C1917] font-semibold' : 'text-[#78716C]'
              }`}
            >
              <LiquidGlassIcon
                icon={item.icon}
                tone="ivory"
                size="xs"
                shape="circle"
                active={active}
              />
              <span className="text-[10px] leading-none truncate max-w-full">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
