import type { LucideIcon } from 'lucide-react';

export type LiquidGlassIconTone =
  | 'sage'
  | 'coral'
  | 'champagne'
  | 'ivory'
  | 'rose'
  | 'mist'
  | 'charcoal';

export type LiquidGlassIconSize = '2xs' | 'xs' | 'sm' | 'md' | 'lg';
export type LiquidGlassIconShape = 'rounded' | 'circle';

const TONE_CLASS: Record<LiquidGlassIconTone, string> = {
  sage: 'glass-icon-sage',
  coral: 'glass-icon-coral',
  champagne: 'glass-icon-champagne',
  ivory: 'glass-icon-ivory',
  rose: 'glass-icon-rose',
  mist: 'glass-icon-mist',
  charcoal: 'glass-icon-charcoal',
};

const SIZE_BOX_CLASS: Record<LiquidGlassIconSize, string> = {
  '2xs': 'w-5 h-5',
  xs: 'w-6 h-6',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-11 h-11',
};

const SIZE_ICON_CLASS: Record<LiquidGlassIconSize, string> = {
  '2xs': 'w-3 h-3',
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-4.5 h-4.5',
  lg: 'w-5 h-5',
};

const SHAPE_CLASS: Record<LiquidGlassIconShape, string> = {
  rounded: 'rounded-xl',
  circle: 'rounded-full',
};

export interface LiquidGlassIconProps {
  icon: LucideIcon;
  tone?: LiquidGlassIconTone;
  size?: LiquidGlassIconSize;
  shape?: LiquidGlassIconShape;
  interactive?: boolean;
  active?: boolean;
  className?: string;
}

export function LiquidGlassIcon({
  icon: Icon,
  tone = 'ivory',
  size = 'md',
  shape = 'rounded',
  interactive = false,
  active = false,
  className = '',
}: LiquidGlassIconProps) {
  const toneClass = active ? TONE_CLASS.charcoal : TONE_CLASS[tone];
  const interactiveClass = interactive ? 'glass-icon-interactive' : '';
  const activeGlowClass = active ? 'glass-icon-active-glow' : '';

  return (
    <div
      aria-hidden="true"
      className={`glass-icon-3d ${toneClass} ${SIZE_BOX_CLASS[size]} ${SHAPE_CLASS[shape]} ${interactiveClass} ${activeGlowClass} flex items-center justify-center shrink-0 ${className}`}
    >
      <Icon className={`relative z-10 ${SIZE_ICON_CLASS[size]} stroke-[2]`} />
    </div>
  );
}
