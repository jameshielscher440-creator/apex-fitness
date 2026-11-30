import {
  addDays,
  differenceInCalendarDays,
  format,
  isSameDay,
  isValid,
  parseISO,
  startOfWeek,
} from "date-fns";

export const DAY_MS = 86_400_000;

export function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function fromDateKey(key: string): Date {
  const parsed = parseISO(`${key}T12:00:00`);
  return isValid(parsed) ? parsed : new Date();
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function yesterdayKey(): string {
  return toDateKey(addDays(new Date(), -1));
}

export function addDaysToKey(key: string, amount: number): string {
  return toDateKey(addDays(fromDateKey(key), amount));
}

export function daysBetweenKeys(start: string, end: string): number {
  return differenceInCalendarDays(fromDateKey(end), fromDateKey(start));
}

export function isToday(key: string): boolean {
  return isSameDay(fromDateKey(key), new Date());
}

export function formatDate(key: string, pattern = "EEE, MMM d"): string {
  return format(fromDateKey(key), pattern);
}

export function formatLongDate(key: string): string {
  return format(fromDateKey(key), "EEEE, MMMM d");
}

export function formatMonthYear(key: string): string {
  return format(fromDateKey(key), "MMMM yyyy");
}

export function weekdayOf(key: string): number {
  return fromDateKey(key).getDay();
}

export function getLastNDates(n: number, ending = todayKey()): string[] {
  return Array.from({ length: n }, (_, i) => addDaysToKey(ending, i - (n - 1)));
}

export function getWeekDates(anchor = new Date()): string[] {
  const start = startOfWeek(anchor, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => toDateKey(addDays(start, i)));
}

export function humanDate(key: string): string {
  const today = todayKey();
  const yesterday = yesterdayKey();
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  return formatDate(key);
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function daysSince(key: string): number {
  return Math.max(0, daysBetweenKeys(key, todayKey()));
}
