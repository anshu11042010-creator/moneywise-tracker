import {
  Award,
  CalendarCheck,
  CheckCircle2,
  Lock,
  Sprout,
  Target,
  Trophy,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { getTodayLocalDate } from '../utils/date';
import {
  computeSavingsMilestones,
  type MilestoneBadgeId,
} from '../utils/milestonesAndSimulator';
import { InnerGlassCard, OuterGlassCard } from './GlassCards';
import { LiquidGlassIcon, type LiquidGlassIconTone } from './LiquidGlassIcon';

const BADGE_VISUALS: Record<
  MilestoneBadgeId,
  {
    icon: typeof Sprout;
    unlockedIconTone: LiquidGlassIconTone;
    unlockedCardTone: 'sage' | 'champagne';
  }
> = {
  first_step: {
    icon: Sprout,
    unlockedIconTone: 'sage',
    unlockedCardTone: 'sage',
  },
  halfway_hero: {
    icon: Target,
    unlockedIconTone: 'champagne',
    unlockedCardTone: 'champagne',
  },
  no_spend_pro: {
    icon: CalendarCheck,
    unlockedIconTone: 'sage',
    unlockedCardTone: 'sage',
  },
  goal_crusher: {
    icon: Trophy,
    unlockedIconTone: 'champagne',
    unlockedCardTone: 'champagne',
  },
};

export function SavingsMilestonesCard() {
  const { transactions, goals } = useFinance();
  const todayStr = getTodayLocalDate();

  const badges = useMemo(
    () => computeSavingsMilestones(transactions, goals, todayStr),
    [transactions, goals, todayStr]
  );

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const prevUnlockedRef = useRef<Record<string, boolean> | null>(null);
  const [justUnlockedIds, setJustUnlockedIds] = useState<MilestoneBadgeId[]>([]);

  useEffect(() => {
    const currentMap: Record<string, boolean> = {};
    for (const badge of badges) {
      currentMap[badge.id] = badge.unlocked;
    }

    if (prevUnlockedRef.current === null) {
      prevUnlockedRef.current = currentMap;
      return;
    }

    const newlyUnlocked = badges
      .filter((b) => b.unlocked && !prevUnlockedRef.current?.[b.id])
      .map((b) => b.id);

    prevUnlockedRef.current = currentMap;

    if (newlyUnlocked.length > 0) {
      setJustUnlockedIds((prev) => Array.from(new Set([...prev, ...newlyUnlocked])));
      const timer = setTimeout(() => {
        setJustUnlockedIds((prev) => prev.filter((id) => !newlyUnlocked.includes(id)));
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [badges]);

  return (
    <OuterGlassCard as="section" className="p-4 sm:p-6" aria-label="Savings Milestones & Badges">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <LiquidGlassIcon icon={Award} tone="champagne" size="md" shape="circle" interactive />
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#1C1917]">
              Savings Milestones &amp; Badges
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[#6B6257]">
              Every small step brings you closer to your financial goals.
            </p>
          </div>
        </div>

        <InnerGlassCard className="px-3.5 py-1.5 inline-flex items-center gap-2 self-start sm:self-auto shrink-0">
          <span className="font-mono-num text-xs sm:text-sm font-bold text-[#1C1917]">
            {unlockedCount} / {badges.length}
          </span>
          <span className="text-xs text-[#6B6257]">Unlocked</span>
        </InnerGlassCard>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {badges.map((badge) => {
          const visual = BADGE_VISUALS[badge.id];
          const isJustUnlocked = justUnlockedIds.includes(badge.id);

          return (
            <InnerGlassCard
              key={badge.id}
              as="article"
              interactive={badge.unlocked}
              tone={badge.unlocked ? visual.unlockedCardTone : 'default'}
              className={`p-4 flex flex-col justify-between gap-3 transition-all duration-200 ${
                badge.unlocked
                  ? 'ring-1 ring-white/85 shadow-[0_10px_24px_rgba(36,24,14,0.09)]'
                  : 'opacity-75'
              } ${isJustUnlocked ? 'animate-badge-unlock' : ''}`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <LiquidGlassIcon
                    icon={badge.unlocked ? visual.icon : Lock}
                    tone={badge.unlocked ? visual.unlockedIconTone : 'ivory'}
                    size="md"
                    shape="circle"
                    interactive={badge.unlocked}
                    className={badge.unlocked ? '' : 'opacity-75'}
                  />

                  {badge.unlocked ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/55 border border-white/80 text-[11px] font-semibold text-[#15803D]">
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                      <span>Unlocked</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/25 border border-white/55 text-[11px] font-medium text-[#6B6257]">
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>Locked</span>
                    </span>
                  )}
                </div>

                <h3
                  className={`mt-3 font-display text-sm sm:text-base font-bold ${
                    badge.unlocked ? 'text-[#1C1917]' : 'text-[#5C5349]'
                  }`}
                >
                  {badge.name}
                </h3>
                <p
                  className={`mt-1 text-xs leading-relaxed ${
                    badge.unlocked ? 'text-[#4A433C]' : 'text-[#6B6257]'
                  }`}
                >
                  {badge.description}
                </p>
              </div>

              <div className="pt-2 border-t border-white/40">
                <p className="text-[11px] font-medium text-[#6B6257]">{badge.progressHint}</p>
              </div>
            </InnerGlassCard>
          );
        })}
      </div>
    </OuterGlassCard>
  );
}
