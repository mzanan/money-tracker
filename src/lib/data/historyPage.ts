import { and, between, desc, inArray, lt, or } from "drizzle-orm";
import {
  ledger_entries as entry,
  ledger_transactions as tx,
} from "@/lib/db/schema";
import { forUser } from "@/lib/db/scope";
import {
  applyListFilters,
  filterByAmount,
  type ListFilterOptions,
} from "@/lib/filters";
import { isAllScope, scopedMovements } from "@/lib/ledger/scope";
import { ledgerTransactionId } from "@/lib/ledger/movements";
import { valuationDates } from "@/lib/ledger/valuation";
import { getScaleOf } from "./cryptoAssets";
import { readWindow, sourceTransactions } from "./ledgerWindow";

export interface HistoryFilter {
  source: string;
  flow: ListFilterOptions["kind"];
  min?: number;
  max?: number;
}
const pageDays = 21;

export async function historyPage(
  userId: string,
  today: string,
  baseCurrency: string,
  filter: HistoryFilter,
  before: string | null,
) {
  await getScaleOf();
  return forUser(userId).snapshot(async (scope) => {
    const txDates = await scope
      .selectDistinct({ day: tx.occurred_on })
      .from(tx, before ? lt(tx.occurred_on, before) : undefined)
      .orderBy(desc(tx.occurred_on))
      .limit(pageDays + 1);
    const entryDates = await scope
      .selectDistinct({ day: entry.occurred_on })
      .from(entry, before ? lt(entry.occurred_on, before) : undefined)
      .orderBy(desc(entry.occurred_on))
      .limit(pageDays + 1);
    const days = [...new Set([...txDates, ...entryDates].map((r) => r.day))]
      .sort()
      .reverse();
    if (!days.length)
      return { movements: [], matches: [], ratesByDate: {}, next: null };
    const end = days[0],
      start = days[Math.min(days.length, pageDays) - 1];
    const next = days.length > pageDays ? start : null;
    const ids = scope
      .select({ id: entry.transaction_id })
      .from(entry, between(entry.occurred_on, start, end));
    const source = filter.source;
    const where = and(
      or(between(tx.occurred_on, start, end), inArray(tx.id, ids)),
      isAllScope(source) ? undefined : sourceTransactions(scope, source),
    )!;
    const window = await readWindow(scope, today, where, {
      displayCurrency: baseCurrency,
    });
    const rows = scopedMovements(window.movements, source).filter(
      (m) => m.occurredOn >= start && m.occurredOn <= end,
    );
    const options = {
      scope: source,
      baseCurrency,
      ratesByDate: window.ratesByDate,
      kind: filter.flow,
      tag: null,
      place: null,
      places: [],
    };
    const matched = filterByAmount(applyListFilters(rows, options), filter, {
      scope: source,
      currency: baseCurrency,
      ratesByDate: window.ratesByDate,
    });
    const matchedIds = new Set(matched.map(ledgerTransactionId));
    const movements = window.movements.filter((m) =>
      matchedIds.has(ledgerTransactionId(m)),
    );
    const dates = valuationDates(movements, today);
    const ratesByDate = Object.fromEntries(
      Object.entries(window.ratesByDate).filter(([date]) => dates.has(date)),
    );
    return { movements, matches: matched.map((m) => m.id), ratesByDate, next };
  });
}
export type HistoryPage = Awaited<ReturnType<typeof historyPage>>;
