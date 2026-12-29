import { storageScale } from "@/lib/constants/currencies";
import { effectiveYearMonth, shiftYearMonth } from "@/lib/dates";
import { roundToScale } from "@/lib/currency";
import { fromMinor } from "@/lib/ledger/amounts";
import { convertOn, movementSpend } from "@/lib/ledger/valuation";
import type { LedgerData } from "@/types/ledger";

export type DashboardFund = ReturnType<typeof emergencyFund>;

export interface Reserve {
  source: string;
  currency: string;
  target: number;
  balance: number | null;
}

export function spendingMonths(today: string) {
  return [3, 2, 1].map((offset) => shiftYearMonth(today.slice(0, 7), -offset));
}

function averageSpending(data: LedgerData, currency: string, months: string[]) {
  const totals = new Map(months.map((month) => [month, 0]));
  for (const movement of data.movements) {
    const month = effectiveYearMonth(movement);
    const total = totals.get(month);
    if (total === undefined) continue;
    const expense = movementSpend(movement, currency, data.ratesByDate);
    if (expense === null) return null;
    totals.set(month, total + expense);
  }
  const values = [...totals.values()];
  if (values.some((total) => total <= 0)) return null;
  return values.reduce((sum, value) => sum + value, 0) / months.length;
}

function reserveAmounts({ source, currency, target, balance }: Reserve) {
  const scale = storageScale(currency);
  const units = (minor: number | null) =>
    minor === null ? null : fromMinor(minor, scale);
  const funded =
    balance === null ? null : Math.min(target, Math.max(0, balance));
  return {
    source,
    currency,
    target: fromMinor(target, scale),
    balance: units(balance),
    funded: units(funded),
    available: units(
      balance === null || funded === null ? null : balance - funded,
    ),
    shortfall: units(funded === null ? null : target - funded),
  };
}

export function emergencyFund(
  reserves: Reserve[],
  manual: { currency: string; amount: number } | null,
  data: LedgerData,
  currency: string,
  today: string,
) {
  const accounts = reserves.map(reserveAmounts);
  const rounded = (amount: number | null) =>
    amount === null ? null : roundToScale(amount, currency);
  const convert = (amount: number | null, from: string) =>
    amount === null || amount === 0
      ? amount
      : convertOn(amount, from, currency, today, data.ratesByDate);
  let total: number | null = accounts.length ? 0 : null;
  for (const account of accounts) {
    const amount = convert(account.funded, account.currency);
    if (amount === null) {
      total = null;
      break;
    }
    total = (total ?? 0) + amount;
  }
  const months = spendingMonths(today);
  const estimatedMonthly = averageSpending(data, currency, months);
  const monthly = manual
    ? convert(manual.amount, manual.currency)
    : estimatedMonthly;
  return {
    currency,
    accounts,
    asOf: today,
    funded: total,
    manual,
    months,
    estimatedMonthly: rounded(estimatedMonthly),
    monthly: rounded(monthly),
    coverageMonths:
      total !== null && monthly !== null && monthly > 0
        ? total / monthly
        : null,
  };
}
