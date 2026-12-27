import { roundForDisplay } from "@/lib/currency";
import { monthBounds } from "@/lib/dates";
import { excludePaidReminders, matchesReminder } from "@/lib/fixedExpenses";
import { computeNextDue } from "@/lib/reminders";
import type { RecurringPayment } from "@/types/db";
import type { Movement, RatesByDate } from "@/types/ledger";

import { convertAsOf } from "./valuation";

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
    .sort((a, b) => a.next_due_on.localeCompare(b.next_due_on));
  const later = active.find((r) => r.next_due_on > end);
  const earlier = excludePaidReminders(
    active.filter((r) => r.next_due_on < start),
    history,
  );
  const pending: RecurringPayment[] = [];
  for (const reminder of active) {
    let date = reminder.next_due_on;
    if (date < start || date > end) continue;
    if (reminder.frequency !== "WEEKLY") {
      if (date > today || excludePaidReminders([reminder], history).length)
        pending.push(reminder);
      continue;
    }
    let remaining =
      reminder.installments_total == null
        ? Infinity
        : reminder.installments_total - reminder.installments_paid;
    while (date <= end && remaining > 0) {
      const next = computeNextDue(date, reminder.frequency);
      const paid =
        date <= today &&
        history.some(
          (row) =>
            row.occurredOn >= date &&
            row.occurredOn < next &&
            matchesReminder(row, reminder),
        );
      if (!paid) pending.push({ ...reminder, next_due_on: date });
      date = next;
      remaining--;
    }
  }
  pending.sort((a, b) => a.next_due_on.localeCompare(b.next_due_on));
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
