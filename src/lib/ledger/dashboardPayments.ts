import {
  addWeeks,
  differenceInCalendarDays,
  formatISO,
  parseISO,
} from "date-fns";

import { roundForDisplay } from "@/lib/currency";
import { monthBounds } from "@/lib/dates";
import { matchesReminder } from "@/lib/fixedExpenses";
import { computeNextDue } from "@/lib/reminders";
import type { RecurringPayment } from "@/types/db";
import type { Movement, RatesByDate } from "@/types/ledger";

import { convertAsOf } from "./valuation";

function monthDates(reminder: RecurringPayment, start: string, end: string) {
  const first = reminder.next_due_on;
  if (first > end) return [];
  if (reminder.frequency !== "WEEKLY") return first < start ? [] : [reminder];
  const due = parseISO(first);
  const skipped = Math.max(
    0,
    Math.ceil(differenceInCalendarDays(parseISO(start), due) / 7),
  );
  const remaining =
    reminder.installments_total == null
      ? Infinity
      : reminder.installments_total - reminder.installments_paid;
  const dates: RecurringPayment[] = [];
  for (let week = skipped; week < remaining; week++) {
    const date = formatISO(addWeeks(due, week), { representation: "date" });
    if (date > end) break;
    dates.push({ ...reminder, next_due_on: date });
  }
  return dates;
}

function byDueDate(a: RecurringPayment, b: RecurringPayment) {
  return a.next_due_on.localeCompare(b.next_due_on);
}

function unpaidFilter(history: Movement[], today: string) {
  const used = new Set<string>();
  return (reminder: RecurringPayment) => {
    const due = reminder.next_due_on;
    if (due > today) return true;
    const next =
      reminder.frequency === "WEEKLY" ? computeNextDue(due, "WEEKLY") : null;
    let payment: Movement | undefined;
    for (const row of history) {
      if (
        row.occurredOn < due ||
        (next && row.occurredOn >= next) ||
        used.has(row.id)
      )
        continue;
      if (!matchesReminder(row, reminder)) continue;
      if (row.recurringId === reminder.id) {
        payment = row;
        break;
      }
      if (!payment || row.occurredOn < payment.occurredOn) payment = row;
    }
    if (!payment) return true;
    used.add(payment.id);
    return false;
  };
}

export function dashboardPayments(
  reminders: RecurringPayment[],
  history: Movement[],
  currency: string,
  rates: RatesByDate,
  today: string,
  available: number | null,
) {
  const month = today.slice(0, 7);
  const [start, end] = monthBounds(month);
  const active = reminders
    .filter(
      (r) =>
        r.active &&
        (r.installments_total == null ||
          r.installments_paid < r.installments_total),
    )
    .sort(byDueDate);
  const later = active.find((r) => r.next_due_on > end);
  const unpaid = unpaidFilter(history, today);
  const pending = active
    .flatMap((reminder) => monthDates(reminder, start, end))
    .sort(
      (a, b) =>
        Number(b.frequency === "WEEKLY") - Number(a.frequency === "WEEKLY") ||
        byDueDate(a, b),
    )
    .filter(unpaid)
    .sort(byDueDate);
  const earlier = active.filter((r) => r.next_due_on < start && unpaid(r));
  let due = 0;
  let firstShortIndex: number | null = null;
  let missingAmount = false;
  let missingRate = false;
  for (const [index, payment] of pending.entries()) {
    if (payment.amount == null || !payment.currency) {
      missingAmount = true;
      continue;
    }
    const amount = convertAsOf(
      payment.amount,
      payment.currency,
      currency,
      today,
      rates,
    );
    if (amount === null) missingRate = true;
    else {
      due += amount;
      if (available !== null && roundForDisplay(available - due, currency) < 0)
        firstShortIndex ??= index;
    }
  }
  const total = missingAmount || missingRate ? null : due;
  const left =
    pending.length && total !== null && available !== null
      ? roundForDisplay(available - total, currency)
      : null;
  if (left === null) firstShortIndex = null;
  const firstShortOn =
    firstShortIndex === null ? null : pending[firstShortIndex].next_due_on;
  return {
    month,
    today,
    pending,
    earlier,
    later,
    total,
    left,
    firstShortOn,
    firstShortIndex,
    missingAmount,
    missingRate,
  };
}
