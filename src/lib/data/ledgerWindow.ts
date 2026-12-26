import { and, between, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { parseAccountCurrencies } from "@/lib/accountCurrencies";
import {
  DEFAULT_BASE_CURRENCY,
  supportedOrDefault,
} from "@/lib/constants/currencies";
import { getScaleOf } from "@/lib/data/cryptoAssets";
import { readFxRatesDailyFor } from "@/lib/data/fxRatesDaily";

import { monthBounds } from "@/lib/dates";
import {
  user_settings,
  accounts,
  ledger_accounts as account,
  ledger_entries as entry,
  ledger_external_ids as ref,
  ledger_transactions as tx,
} from "@/lib/db/schema";
import type { UserScope } from "@/lib/db/scope";
import { buildMovements } from "@/lib/ledger/movements";
import {
  ratesByDateFor,
  valuationCurrencies,
  valuationDates,
} from "@/lib/ledger/valuation";
import type { LedgerData } from "@/types/ledger";
import type { userToday } from "@/lib/preferences.server";

export type LedgerDay = string | typeof userToday;

export function inWindow(scope: UserScope, first: string, last: string) {
  const [start] = monthBounds(first);
  const [, end] = monthBounds(last);
  const entries = scope
    .select({ id: entry.transaction_id })
    .from(entry, between(entry.occurred_on, start, end));
  return or(
    between(tx.occurred_on, start, end),
    between(tx.budget_month, first, last),
    inArray(tx.id, entries),
  )!;
}

export async function readWindow(
  scope: UserScope,
  day: LedgerDay,
  where: SQL,
  options: {
    declaredCurrencies?: string[];
    displayCurrency?: string;
  } = {},
): Promise<LedgerData & { today: string }> {
  const transactions = await scope.selectFrom(tx, where);
  const ids = transactions.map((row) => row.id);
  const entries = ids.length
    ? await scope.selectFrom(
        entry,
        sql`${entry.transaction_id} = any(${sql.param(ids)}::text[])`,
      )
    : [];
  const externalIds = ids.length
    ? await scope
        .select({
          transaction_id: ref.transaction_id,
          origin: ref.origin,
          external_id: ref.external_id,
        })
        .from(ref, sql`${ref.transaction_id} = any(${sql.param(ids)}::text[])`)
    : [];
  const accountRows = await scope.selectFrom(account);
  const declared =
    options.declaredCurrencies ??
    (
      await scope.select({ currency: accounts.currency }).from(accounts)
    ).flatMap((row) => parseAccountCurrencies(row.currency));
  const [settings] = await scope
    .select({
      timezone: user_settings.timezone,
      currencies: user_settings.currencies,
      base_currency: user_settings.base_currency,
    })
    .from(user_settings);
  const today = typeof day === "string" ? day : await day(settings?.timezone);
  const scaleOf = await getScaleOf();
  const movements = buildMovements(
    { transactions, entries, externalIds, accounts: accountRows },
    scaleOf,
  );
  const currencies = valuationCurrencies(
    [DEFAULT_BASE_CURRENCY, settings?.base_currency ?? DEFAULT_BASE_CURRENCY],
    supportedOrDefault(settings?.currencies ?? []),
    accountRows.map((a) => a.currency),
    options.displayCurrency ? [...declared, options.displayCurrency] : declared,
  );
  const dates = valuationDates(movements, today);
  const ratesByDate = ratesByDateFor(
    await readFxRatesDailyFor(currencies, dates, scope.shared()),
    dates,
    currencies,
  );
  return { movements, ratesByDate, today };
}

export function sourceTransactions(scope: UserScope, source: string) {
  return inArray(
    tx.id,
    scope
      .select({ id: entry.transaction_id })
      .from(entry, and(eq(account.kind, "asset"), eq(account.key, source)))
      .innerJoin(account, eq(account.id, entry.account_id)),
  );
}
