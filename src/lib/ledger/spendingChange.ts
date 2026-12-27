import { ALL_SOURCES } from "@/lib/constants/sources";
import { roundForDisplay } from "@/lib/currency";
import { monthBounds, shiftYearMonth } from "@/lib/dates";
import type { Movement, RatesByDate } from "@/types/ledger";

import { expenseDescription } from "./expenseBreakdown";
import { monthMovements } from "./scope";
import { movementSpend } from "./valuation";

function spending(
  rows: Movement[],
  through: string,
  currency: string,
  rates: RatesByDate,
) {
  const groups = new Map<string, number>();
  let total = 0;
  for (const row of rows) {
    if (row.occurredOn > through) continue;
    const value = movementSpend(row, currency, rates);
    if (value === null) return null;
    total += value;
    const { label } = expenseDescription(row);
    if (label && value) groups.set(label, (groups.get(label) ?? 0) + value);
  }
  return total > 0 ? { total, groups } : null;
}

export function spendingChange(
  movements: Movement[],
  currentRows: Movement[],
  month: string,
  today: string,
  currency: string,
  rates: RatesByDate,
) {
  if (month > today.slice(0, 7)) return null;
  const previous = shiftYearMonth(month, -1);
  const [, end] = monthBounds(month);
  const [, previousEnd] = monthBounds(previous);
  const days =
    today < end
      ? Math.min(Number(today.slice(8)), Number(previousEnd.slice(8)))
      : null;
  const cutoff = (last: string) =>
    days ? last.slice(0, 8) + String(days).padStart(2, "0") : last;
  const before = spending(
    monthMovements(movements, ALL_SOURCES, previous),
    cutoff(previousEnd),
    currency,
    rates,
  );
  if (!before) return null;
  const now = spending(currentRows, cutoff(end), currency, rates);
  if (!now) return null;
  const delta = roundForDisplay(now.total - before.total, currency);
  let driver = null;
  for (const label of new Set([
    ...now.groups.keys(),
    ...before.groups.keys(),
  ])) {
    const change = roundForDisplay(
      (now.groups.get(label) ?? 0) - (before.groups.get(label) ?? 0),
      currency,
    );
    if (
      change * delta > 0 &&
      Math.abs(change) > Math.abs(driver?.change ?? 0)
    ) {
      driver = { label, change };
    }
  }
  const percent = Math.round((Math.abs(delta) / before.total) * 100);
  return { previous, days, delta, percent, driver };
}
