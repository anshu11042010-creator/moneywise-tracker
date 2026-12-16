import type { CurrencyDisplay } from '../types/finance';

export function formatCurrency(amount: number, display: CurrencyDisplay = 'INR_IN'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const isWhole = Math.abs(safeAmount - Math.round(safeAmount)) < 0.005;
  const fractionDigits = isWhole ? 0 : 2;

  if (display === 'INR_INTL') {
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(Math.abs(safeAmount));
    return `${safeAmount < 0 ? '-' : ''}₹${formatted}`;
  }

  if (display === 'INR_CODE') {
    const formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(Math.abs(safeAmount));
    return `${safeAmount < 0 ? '-' : ''}INR ${formatted}`;
  }

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Math.abs(safeAmount));
  return `${safeAmount < 0 ? '-' : ''}₹${formatted}`;
}
