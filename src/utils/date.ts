function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayLocalDate(): string {
  return toLocalDateString(new Date());
}

export function parseLocalDate(dateStr: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return null;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return null;
  }
  return parsed;
}

export function isValidLocalDate(dateStr: string): boolean {
  return parseLocalDate(dateStr) !== null;
}

export function shiftLocalDate(baseDateStr: string, offsetDays: number): string {
  const base = parseLocalDate(baseDateStr) ?? new Date();
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDays);
  return toLocalDateString(next);
}

export function daysBetweenLocalDates(fromStr: string, toStr: string): number {
  const from = parseLocalDate(fromStr);
  const to = parseLocalDate(toStr);
  if (!from || !to) return 0;
  const utcFrom = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const utcTo = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((utcTo - utcFrom) / 86_400_000);
}

export function formatDisplayDate(dateStr: string): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function getStartOfWeekLocal(referenceDateStr: string): string {
  const ref = parseLocalDate(referenceDateStr) ?? new Date();
  // Week starts Monday (1) through Sunday (0 -> 6 days back)
  const day = ref.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return shiftLocalDate(toLocalDateString(ref), diffToMonday);
}

export function isDateInRange(dateStr: string, startStr: string, endStr: string): boolean {
  return dateStr >= startStr && dateStr <= endStr;
}

export function getLocalMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function enumerateLocalDates(startStr: string, endStr: string): string[] {
  const days: string[] = [];
  const total = daysBetweenLocalDates(startStr, endStr);
  if (total < 0 || total > 3650) return days;
  for (let i = 0; i <= total; i += 1) {
    days.push(shiftLocalDate(startStr, i));
  }
  return days;
}
