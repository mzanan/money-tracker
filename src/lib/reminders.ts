import {
  addMonths,
  addWeeks,
  addYears,
  format,
  parseISO,
  getDaysInMonth,
} from "date-fns";

import { dayOfMonth } from "@/lib/dates";
import type { RecurringFrequency, RecurringPayment } from "@/types/db";

export const FREQUENCY_OPTIONS: {
  value: RecurringFrequency;
  label: string;
}[] = [
  { value: "WEEKLY", label: "Weekly" },
  { value: "MONTHLY", label: "Monthly" },
  { value: "YEARLY", label: "Yearly" },
  { value: "CUSTOM_MONTHS", label: "Every N months" },
];

export function hasPendingInstallments(
  reminder: Pick<
    RecurringPayment,
    "active" | "installments_total" | "installments_paid"
  >,
) {
  return (
    reminder.active &&
    (reminder.installments_total == null ||
      reminder.installments_paid < reminder.installments_total)
  );
}

export function normalizeInterval(
  frequency: string,
  intervalMonths?: number | null,
): number | null {
  return frequency === "CUSTOM_MONTHS" ? (intervalMonths ?? 1) : null;
}

export const REMINDER_LABEL_MAX = 80;

export function parseIntervalMonths(raw: string): number {
  return Number(raw) || 1;
}

export function buildRepeatInput({
  description,
  tags,
  accountLabel,
  frequency,
  intervalMonths,
}: {
  description: string;
  tags: ReadonlyArray<string>;
  accountLabel: string;
  frequency: RecurringFrequency;
  intervalMonths: string;
}): {
  label: string;
  frequency: RecurringFrequency;
  intervalMonths: number | null;
} {
  return {
    label: defaultReminderTitle(description, tags, accountLabel).slice(
      0,
      REMINDER_LABEL_MAX,
    ),
    frequency,
    intervalMonths:
      frequency === "CUSTOM_MONTHS"
        ? parseIntervalMonths(intervalMonths)
        : null,
  };
}

export function defaultReminderTitle(
  note: string | null | undefined,
  tags: ReadonlyArray<string>,
  accountLabel: string,
): string {
  return note?.trim() || tags[0] || accountLabel;
}

export function renamedReminderLabel(
  previousNote: string | null | undefined,
  nextNote: string | null | undefined,
): string | null {
  const next = nextNote?.trim();
  if (!next || next === previousNote?.trim()) return null;
  return next.slice(0, REMINDER_LABEL_MAX);
}

export function scheduledDay(due: string, frequency: RecurringFrequency) {
  return frequency === "WEEKLY" ? null : dayOfMonth(due);
}

export function editedScheduledDay(
  current: RecurringPayment,
  due: string,
  frequency: RecurringFrequency,
  interval: number | null,
) {
  const day = scheduledDay(due, frequency);
  const agreed = current.scheduled_day;
  if (
    day &&
    agreed &&
    day < agreed &&
    current.installments_paid > 0 &&
    current.frequency === frequency &&
    current.interval_months === interval &&
    day === getDaysInMonth(parseISO(due)) &&
    computeNextDue(due, frequency, interval, agreed) === current.next_due_on
  )
    return agreed;
  return day;
}

export function nextSchedule(
  row: Pick<
    RecurringPayment,
    "next_due_on" | "frequency" | "interval_months" | "scheduled_day"
  >,
) {
  const { next_due_on, frequency, interval_months } = row;
  const day =
    frequency === "WEEKLY"
      ? null
      : (row.scheduled_day ?? scheduledDay(next_due_on, frequency));
  return {
    scheduled_day: day,
    next_due_on: computeNextDue(next_due_on, frequency, interval_months, day),
  };
}

export function computeNextDue(
  fromIso: string,
  frequency: RecurringFrequency,
  intervalMonths?: number | null,
  day?: number | null,
): string {
  const date = parseISO(fromIso);
  let next: Date;
  switch (frequency) {
    case "WEEKLY":
      next = addWeeks(date, 1);
      break;
    case "YEARLY":
      next = addYears(date, 1);
      break;
    case "CUSTOM_MONTHS":
      next = addMonths(date, Math.max(1, intervalMonths ?? 1));
      break;
    case "MONTHLY":
    default:
      next = addMonths(date, 1);
      break;
  }
  if (day && frequency !== "WEEKLY")
    next.setDate(Math.min(day, getDaysInMonth(next)));
  return format(next, "yyyy-MM-dd");
}

export function frequencyLabel(
  frequency: RecurringFrequency,
  intervalMonths?: number | null,
): string {
  switch (frequency) {
    case "WEEKLY":
      return "Weekly";
    case "MONTHLY":
      return "Monthly";
    case "YEARLY":
      return "Yearly";
    case "CUSTOM_MONTHS":
      return `Every ${Math.max(1, intervalMonths ?? 1)} months`;
  }
}

const MONTHS_PER_CYCLE: Record<RecurringFrequency, number> = {
  WEEKLY: 12 / 52,
  MONTHLY: 1,
  YEARLY: 12,
  CUSTOM_MONTHS: 1,
};

export function monthsPerCycle(
  frequency: RecurringFrequency,
  intervalMonths?: number | null,
): number {
  if (frequency === "CUSTOM_MONTHS") return Math.max(1, intervalMonths ?? 1);
  return MONTHS_PER_CYCLE[frequency];
}

export function daysBetween(fromIso: string, toIso: string): number {
  const from = parseISO(fromIso).getTime();
  const to = parseISO(toIso).getTime();
  return Math.round((to - from) / 86_400_000);
}

export function dueSoon<T extends { next_due_on: string }>(
  reminders: readonly T[],
  today: string,
  withinDays = 7,
): T[] {
  return reminders
    .filter((r) => daysBetween(today, r.next_due_on) <= withinDays)
    .sort((a, b) => a.next_due_on.localeCompare(b.next_due_on));
}

export function dueLabel(nextDueOn: string, todayIso: string): string {
  const diff = daysBetween(todayIso, nextDueOn);
  if (diff < 0) {
    const n = Math.abs(diff);
    return n === 1 ? "Overdue by 1 day" : `Overdue by ${n} days`;
  }
  if (diff === 0) return "Due today";
  if (diff === 1) return "Due tomorrow";
  if (diff < 30) return `Due in ${diff} days`;
  const months = Math.round(diff / 30);
  return months <= 1 ? "Due in ~1 month" : `Due in ~${months} months`;
}

export function reminderMetaSegments(reminder: RecurringPayment): string[] {
  const segments = [
    frequencyLabel(reminder.frequency, reminder.interval_months),
  ];
  if (reminder.installments_total != null) {
    segments.push(
      `${reminder.installments_paid}/${reminder.installments_total} paid`,
    );
  }
  return segments;
}

export function dueSummary(
  rows: readonly { next_due_on: string }[],
  today: string,
) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const days = daysBetween(today, row.next_due_on);
    const label =
      days < 0 ? "overdue" : dueLabel(row.next_due_on, today).toLowerCase();
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts, ([label, count]) => count + " " + label).join(
    " · ",
  );
}
