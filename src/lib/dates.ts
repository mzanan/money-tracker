import { addDays, format, isValid, parse, subDays } from "date-fns";
import { enUS } from "date-fns/locale";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export function todayInTz(timezone: string): string {
  return formatInTimeZone(new Date(), timezone, "yyyy-MM-dd");
}

export function dateInTz(iso: string, timezone: string): string {
  return formatInTimeZone(new Date(iso), timezone, "yyyy-MM-dd");
}

export function timeInTz(iso: string, timezone: string): string {
  return formatInTimeZone(new Date(iso), timezone, "HH:mm");
}

export function editedOccurredAt({
  date,
  time,
  initialAt,
  timezone,
}: {
  date: string;
  time: string;
  initialAt: string;
  timezone: string;
}): string | undefined {
  const initialTime = timeInTz(initialAt, timezone);
  const picked = /^\d{2}:\d{2}$/.test(time) ? time : initialTime;
  if (picked === initialTime && date === dateInTz(initialAt, timezone)) {
    return undefined;
  }
  return fromZonedTime(`${date}T${picked}:00`, timezone).toISOString();
}

export function thisYearMonth(timezone: string): string {
  return formatInTimeZone(new Date(), timezone, "yyyy-MM");
}

export function monthBounds(yearMonth: string): [string, string] {
  const start = `${yearMonth}-01`;
  const date = parse(start, "yyyy-MM-dd", new Date());
  const lastDay = new Date(
    date.getFullYear(),
    date.getMonth() + 1,
    0,
  ).getDate();
  const end = `${yearMonth}-${String(lastDay).padStart(2, "0")}`;
  return [start, end];
}

export function daysBefore(dateStr: string, days: number): string {
  return addUtcDays(dateStr, -days);
}

export function addUtcDays(dateStr: string, days: number): string {
  return new Date(Date.parse(`${dateStr}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let day = from; day <= to; day = addUtcDays(day, 1)) dates.push(day);
  return dates;
}

export function dayDiff(a: string, b: string): number {
  const msPerDay = 86_400_000;
  return Math.round(
    (Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / msPerDay,
  );
}

export function daysAround(occurredOn: string, windowDays: number): string[] {
  const center = new Date(`${occurredOn}T00:00:00Z`);
  return Array.from({ length: windowDays * 2 + 1 }, (_, i) =>
    format(addDays(center, i - windowDays), "yyyy-MM-dd"),
  );
}

export function dayWindow(
  occurredOn: string,
  windowDays: number,
): { start: string; end: string } {
  const center = new Date(`${occurredOn}T00:00:00Z`);
  return {
    start: format(subDays(center, windowDays), "yyyy-MM-dd"),
    end: format(addDays(center, windowDays), "yyyy-MM-dd"),
  };
}

export function formatYmd(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function parseYmd(day: string): Date {
  return parse(day, "yyyy-MM-dd", new Date());
}

export function formatYm(date: Date): string {
  return format(date, "yyyy-MM");
}

export function shiftYearMonth(yearMonth: string, delta: number): string {
  const date = parse(`${yearMonth}-01`, "yyyy-MM-dd", new Date());
  date.setMonth(date.getMonth() + delta);
  return format(date, "yyyy-MM");
}

export function formatDayLong(yyyymmdd: string, today: string): string {
  if (yyyymmdd === today) return "Today";
  if (yyyymmdd === daysBefore(today, 1)) return "Yesterday";
  const date = parse(yyyymmdd, "yyyy-MM-dd", new Date());
  return format(date, "EEEE, MMMM d", { locale: enUS });
}

export function formatDateShort(yyyymmdd: string): string {
  const date = parse(yyyymmdd, "yyyy-MM-dd", new Date());
  return format(date, "MMM d, yyyy", { locale: enUS });
}

export function formatYearMonthLong(yearMonth: string): string {
  const date = parse(`${yearMonth}-01`, "yyyy-MM-dd", new Date());
  return format(date, "MMMM yyyy", { locale: enUS });
}

export function formatMonthShort(yearMonth: string): string {
  const date = parse(`${yearMonth}-01`, "yyyy-MM-dd", new Date());
  return format(date, "MMM", { locale: enUS });
}

export function formatMonthLong(yearMonth: string): string {
  const date = parse(`${yearMonth}-01`, "yyyy-MM-dd", new Date());
  return format(date, "MMMM", { locale: enUS });
}

export function formatDayShort(yyyymmdd: string): string {
  const date = parse(yyyymmdd, "yyyy-MM-dd", new Date());
  return format(date, "MMM d", { locale: enUS });
}

export function formatYearMonthShort(yearMonth: string): string {
  const date = parse(`${yearMonth}-01`, "yyyy-MM-dd", new Date());
  return format(date, "MMM yyyy", { locale: enUS });
}

export function isValidYearMonth(value: string): boolean {
  return !value.startsWith("0000") && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parse(value, "yyyy-MM-dd", new Date());
  return isValid(parsed) && format(parsed, "yyyy-MM-dd") === value;
}

export function oldestYearMonthFrom(
  rows: ReadonlyArray<{ occurredOn: string }>,
): string | null {
  if (rows.length === 0) return null;
  let oldest = rows[0].occurredOn;
  for (const row of rows) {
    if (row.occurredOn < oldest) oldest = row.occurredOn;
  }
  return oldest.slice(0, 7);
}

export function newestYearMonthFrom(
  rows: ReadonlyArray<{ occurredOn: string; budgetMonth: string | null }>,
): string | null {
  if (rows.length === 0) return null;
  let newest = effectiveYearMonth(rows[0]);
  for (const row of rows) {
    const month = effectiveYearMonth(row);
    if (month > newest) newest = month;
  }
  return newest;
}

export function effectiveYearMonth(row: {
  occurredOn: string;
  budgetMonth: string | null;
}): string {
  return row.budgetMonth ?? row.occurredOn.slice(0, 7);
}

export function forwardMonthCap(base: string, newest: string | null): string {
  return newest !== null && newest > base ? newest : base;
}

export function getSupportedTimezones(): string[] {
  try {
    const intl = Intl as typeof Intl & {
      supportedValuesOf?: (key: string) => string[];
    };
    return intl.supportedValuesOf?.("timeZone") ?? [];
  } catch {
    return [];
  }
}

export function timeAgo(iso: string | null): string {
  if (!iso) return "Never synced";
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

export function subscribeDeviceTimezone(): () => void {
  return () => undefined;
}

export function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function dayOfMonth(yyyymmdd: string): number {
  return Number(yyyymmdd.slice(8, 10));
}

export const DAY_LABEL_FORMAT = "EEE LLL d";

export const MONTH_LABEL_SIZERS: readonly string[] = Array.from(
  { length: 12 },
  (_, month) =>
    formatYearMonthShort(`2000-${String(month + 1).padStart(2, "0")}`),
);

export const DAY_LABEL_SIZERS: readonly string[] = [
  "Today",
  ...Array.from({ length: 12 }, (_, month) =>
    Array.from({ length: 7 }, (_, offset) =>
      format(new Date(2000, month, 22 + offset), DAY_LABEL_FORMAT, {
        locale: enUS,
      }),
    ),
  ).flat(),
];
