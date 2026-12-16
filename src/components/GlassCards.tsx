import type { HTMLAttributes, ReactNode } from 'react';

type CardTag = 'div' | 'section' | 'article';
type InnerGlassTone = 'default' | 'sage' | 'champagne' | 'rose';

interface OuterGlassCardProps extends HTMLAttributes<HTMLElement> {
  as?: CardTag;
  interactive?: boolean;
  children: ReactNode;
}

export function OuterGlassCard({
  as = 'section',
  interactive = false,
  className = '',
  children,
  ...rest
}: OuterGlassCardProps) {
  const Tag = as;
  return (
    <Tag
      className={`rounded-2xl outer-glass-card ${
        interactive ? 'outer-glass-card-interactive' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}

interface InnerGlassCardProps extends HTMLAttributes<HTMLElement> {
  as?: CardTag;
  interactive?: boolean;
  tone?: InnerGlassTone;
  children: ReactNode;
}

const INNER_TONE_CLASS: Record<InnerGlassTone, string> = {
  default: '',
  sage: 'inner-glass-sage',
  champagne: 'inner-glass-champagne',
  rose: 'inner-glass-rose',
};

export function InnerGlassCard({
  as = 'div',
  interactive = false,
  tone = 'default',
  className = '',
  children,
  ...rest
}: InnerGlassCardProps) {
  const Tag = as;
  return (
    <Tag
      className={`rounded-xl inner-glass-card ${INNER_TONE_CLASS[tone]} ${
        interactive ? 'inner-glass-card-interactive' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
