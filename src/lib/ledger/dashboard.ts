import { differenceInCalendarMonths, parseISO } from "date-fns";

import { shiftYearMonth } from "@/lib/dates";
import { parseMoneySuffix, roundForDisplay } from "@/lib/currency";
import { HIDDEN_AMOUNT } from "@/lib/preferences";
import { ALL_SOURCES } from "@/lib/constants/sources";
import type { RecurringPayment } from "@/types/db";
import type { Movement, RatesByDate } from "@/types/ledger";

import type { DashboardFund } from "./emergencyFund";
import type { DashboardDebt } from "./dashboardDebts";
import { dashboardPayments } from "./dashboardPayments";
import {
  expenseBreakdown,
  expenseDescription,
  type ExpenseItem,
} from "./expenseBreakdown";
import { assetLines, isOpeningMovement } from "./movements";
import {
  countedLines,
  flowValue,
  periodTotals,
  scopeBalanceDetail,
} from "./scope";
import { lineValue, movementSpend } from "./valuation";

export function dashboardLabel(text: string, hidden: boolean) {
  if (!hidden) return text;
  return text
    .split("·")
    .map((part) => (parseMoneySuffix(part) ? HIDDEN_AMOUNT : part))
    .join("·");
}

export function dashboardBalance(
  movements: Movement[],
  reminders: RecurringPayment[],
  currency: string,
  rates: RatesByDate,
  today: string,
  held: ReadonlySet<string>,
  debts?: DashboardDebt[] | null,
  fund?: DashboardFund | null,
) {
  const current = movements.filter((m) => m.occurredOn <= today);
  const balance = scopeBalanceDetail(
    current,
    ALL_SOURCES,
    currency,
    rates,
    today,
    held,
  );
  const openings = new Set(
    current
      .filter(isOpeningMovement)
      .flatMap((m) => assetLines(m).map((line) => line.accountId)),
  );
  const assets = current
    .flatMap((m) => assetLines(m))
    .filter((line) => !held.has(line.key));
  const known =
    assets.length > 0 && assets.every((line) => openings.has(line.accountId));
  const reserved =
    fund === null ||
    (fund && (fund.currency !== currency || fund.asOf !== today))
      ? null
      : fund?.accounts.length
        ? fund.funded
        : 0;
  const total =
    known && !balance.unrated.length && reserved !== null
      ? balance.total - reserved
      : null;
  return {
    total,
    known,
    hasEntries: assets.length > 0,
    payments: dashboardPayments(
      reminders,
      current,
      currency,
      rates,
      today,
      total,
      debts,
    ),
  };
}

export function dashboardMonth(
  rows: Movement[],
  currency: string,
  rates: RatesByDate,
) {
  const currencies = new Map<string, { income: number; expense: number }>();
  let incomplete = false;
  const expenses: ExpenseItem[] = [];
  for (const row of rows) {
    for (const line of countedLines(row, ALL_SOURCES)) {
      const rowTotals = currencies.get(line.currency) ?? {
        income: 0,
        expense: 0,
      };
      const flow = flowValue(line, ALL_SOURCES);
      rowTotals[flow.kind] += flow.amount;
      currencies.set(line.currency, rowTotals);
      if (lineValue(line, currency, rates) === null) incomplete = true;
    }
    const value = movementSpend(row, currency, rates);
    if (value)
      expenses.push({
        id: row.id,
        amount: value,
        ...expenseDescription(row),
        date: row.occurredOn,
      });
  }
  if (incomplete) {
    const native = Array.from(currencies, ([currency, amounts]) => ({
      currency,
      ...amounts,
    }));
    return { native, totals: null, breakdown: null, spentPercent: null };
  }
  const totals = currencies.size
    ? periodTotals(rows, ALL_SOURCES, currency, rates)
    : null;
  return {
    native: [],
    totals: totals && { ...totals, net: roundForDisplay(totals.net, currency) },
    spentPercent:
      totals && totals.income > 0 && totals.expense >= 0
        ? Math.round((1000 * totals.expense) / totals.income) / 10
        : null,
    breakdown: expenses.length ? expenseBreakdown(expenses) : null,
  };
}

export function trendWindow(
  anchor: string,
  selected: string,
  oldest: string | null,
  newest: string,
) {
  const size = 6;
  const distance = differenceInCalendarMonths(
    parseISO(selected),
    parseISO(anchor),
  );
  const end = shiftYearMonth(anchor, Math.ceil(distance / size) * size);
  const start = shiftYearMonth(end, 1 - size);
  const back = shiftYearMonth(selected, -size);
  const ahead = shiftYearMonth(selected, size);
  return {
    start,
    end,
    previous: oldest && oldest < start ? (back < oldest ? oldest : back) : null,
    next: newest > end ? (ahead > newest ? newest : ahead) : null,
  };
}
