import { and, eq, inArray, isNotNull, or, sql } from "drizzle-orm";
import { cashWithdrawalSources, kindOfSource } from "@/lib/constants/sources";
import {
  ledger_accounts as account,
  ledger_entries as entry,
  ledger_external_ids as ref,
  ledger_transactions as tx,
} from "@/lib/db/schema";
import { forUser, type UserScope } from "@/lib/db/scope";
import { fromMinor } from "@/lib/ledger/amounts";
import { ledgerTransactionId } from "@/lib/ledger/movements";
import { valuationDates } from "@/lib/ledger/valuation";
import { readOpeningBalances } from "./openingBalances";
import { accountMetadataIn } from "./accounts";
import { adjacentActivityDates } from "./adjacentActivityDates";
import { getScaleOf } from "./cryptoAssets";
import { inWindow, readWindow } from "./ledgerWindow";

async function summary(scope: UserScope) {
  const rows = await scope
    .select({
      key: account.key,
      kind: account.kind,
      currency: account.currency,
      minor: sql<string>`sum(${entry.amount})`,
      earliest: sql<
        string | null
      >`to_char(min(${entry.occurred_on}) filter(where ${entry.role} in ('amount','withdrawal')),'YYYY-MM')`,
      latest: sql<
        string | null
      >`to_char(max(${entry.occurred_on}) filter(where ${entry.role} in ('amount','withdrawal') and ${tx.budget_month} is null),'YYYY-MM')`,
      hasFlow: sql<boolean>`bool_or(${entry.transaction_id} not in (
 select e.transaction_id from ledger_entries e join ledger_accounts a on a.id=e.account_id and a.user_id=e.user_id
 where e.user_id=${scope.userId} and a.kind='equity' and a.key='opening-balance'))`,
    })
    .from(entry)
    .innerJoin(account, eq(entry.account_id, account.id))
    .innerJoin(tx, eq(tx.id, entry.transaction_id))
    .groupBy(account.key, account.kind, account.currency);
  const bounds = await scope
    .select({
      oldest: sql<string | null>`to_char(min(${tx.occurred_on}), 'YYYY-MM')`,
      newest: sql<string | null>`greatest(max(${tx.budget_month}),
        to_char(max(${tx.occurred_on}) filter(where ${tx.budget_month} is null), 'YYYY-MM'))`,
    })
    .from(tx);
  const refs = await scope
    .selectDistinct({ origin: ref.origin })
    .from(
      ref,
      sql`(${ref.external_id} like 'csv:%' or ${ref.external_id} not like '%:%' or ${ref.external_id} like '%:fee')`,
    );
  const tags = await scope
    .select({
      recent: sql<string[]>`array(
 select tag from (
 select distinct on (tag) tag,t.occurred_on,t.occurred_at,t.id,position
 from ledger_transactions t cross join lateral jsonb_array_elements_text(t.tags) with ordinality as tags(tag,position)
 where t.user_id=${scope.userId} and tag <> ''
 order by tag,t.occurred_on desc,t.occurred_at desc,t.id desc,position
 ) latest order by occurred_on desc,occurred_at desc,id desc,position limit 12)`,
    })
    .from(tx)
    .limit(1);
  const scaleOf = await getScaleOf();
  const balances = rows
    .filter(
      (r) => r.kind === "asset" || r.kind === "expense" || r.kind === "income",
    )
    .map(({ key, kind, currency, minor, hasFlow }) => ({
      key,
      kind,
      currency,
      hasFlow,
      amount: fromMinor(Number(minor), scaleOf(currency)),
    }));
  const assets = new Set(
    rows.filter((row) => row.kind === "asset").map((row) => row.key),
  );
  for (const row of rows) {
    if (row.kind !== "asset") continue;
    if (row.earliest && (!bounds[0].oldest || row.earliest < bounds[0].oldest))
      bounds[0].oldest = row.earliest;
    if (row.latest && row.latest > (bounds[0].newest ?? ""))
      bounds[0].newest = row.latest;
  }
  return {
    ...bounds[0],
    balances,
    assets,
    csvSources: refs
      .map((r) => r.origin)
      .filter((s) => kindOfSource(s) === "csv")
      .sort(),
    recentTags: tags[0]?.recent ?? [],
  };
}

async function rankWithdrawalSources(
  scope: UserScope,
  sources: string[],
  assets: Set<string>,
) {
  const options = cashWithdrawalSources(sources);
  const used = options.filter((key) => assets.has(key));
  if (used.length < 2)
    return [...used, ...options.filter((key) => !assets.has(key))];
  const counts = await scope
    .select({
      key: account.key,
      uses: sql<number>`count(distinct ${entry.transaction_id} collate "C")::int`,
    })
    .from(entry, and(eq(account.kind, "asset"), inArray(account.key, used)))
    .innerJoin(account, eq(entry.account_id, account.id))
    .groupBy(account.key);
  const usage = new Map(counts.map((r) => [r.key, r.uses]));
  return options.sort((a, b) => (usage.get(b) ?? 0) - (usage.get(a) ?? 0));
}

export async function monthlyLedger(
  userId: string,
  today: string,
  yearMonth: string,
  extraSources: string[] = [],
) {
  await getScaleOf();
  return forUser(userId).snapshot(async (scope) => {
    const { assets, ...meta } = await summary(scope);
    const accountMetadata = await accountMetadataIn(scope);
    const sources = [
      ...new Set([
        ...assets,
        ...Object.keys(accountMetadata.labels),
        ...extraSources,
      ]),
    ].sort();
    const withdrawalSources = await rankWithdrawalSources(
      scope,
      sources,
      assets,
    );
    const window = await readWindow(
      scope,
      today,
      or(
        inWindow(scope, yearMonth, yearMonth),
        isNotNull(tx.transit_destination),
      )!,
      {
        declaredCurrencies: Object.values(accountMetadata.currencies).flat(),
      },
    );
    const ids = new Set(
      window.movements
        .filter(
          (m) =>
            m.transitDestination ||
            m.budgetMonth === yearMonth ||
            m.occurredOn.startsWith(yearMonth) ||
            m.lines.some((l) => l.occurredOn.startsWith(yearMonth)),
        )
        .map(ledgerTransactionId),
    );
    const movements = window.movements.filter((m) =>
      ids.has(ledgerTransactionId(m)),
    );
    const dates = valuationDates(movements, today);
    const ratesByDate = Object.fromEntries(
      Object.entries(window.ratesByDate).filter(([day]) => dates.has(day)),
    );
    return {
      ...meta,
      yearMonth,
      today,
      accountMetadata,
      openings: await readOpeningBalances(scope),
      adjacentActivityDates: await adjacentActivityDates(scope, yearMonth),
      sources,
      withdrawalSources,
      movements,
      ratesByDate,
    };
  });
}
export type MonthlyLedger = Awaited<ReturnType<typeof monthlyLedger>>;
