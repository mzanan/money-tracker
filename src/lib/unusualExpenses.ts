import { isFixedTransaction } from "@/lib/fixedExpenses";
import { expenseMovements } from "@/lib/ledger/movements";
import { movementSpend } from "@/lib/ledger/valuation";

import type { Movement, RatesByDate } from "@/types/ledger";

export const UNUSUAL_MEDIAN_MULTIPLIER = 3;
export const UNUSUAL_MIN_SAMPLE = 5;
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function findUnusualExpenses(
  monthMovements: Movement[],
  fixedLabels: string[],
  baseCurrency: string,
  ratesByDate: RatesByDate,
): Movement[] {
  const valued: { tx: Movement; value: number }[] = [];
  for (const tx of expenseMovements(monthMovements)) {
    const value = movementSpend(tx, baseCurrency, ratesByDate);
    if (value !== null) valued.push({ tx, value });
  }

  if (valued.length < UNUSUAL_MIN_SAMPLE) return [];

  const threshold =
    median(valued.map((row) => row.value)) * UNUSUAL_MEDIAN_MULTIPLIER;

  return valued
    .filter(
      ({ tx, value }) =>
        value >= threshold &&
        tx.isFixed == null &&
        isFixedTransaction(tx, fixedLabels) === false,
    )
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
    .map(({ tx }) => tx);
}
