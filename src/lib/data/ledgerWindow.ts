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
  ledger_external_ids as ref,
  ledger_transactions as tx,
} from "@/lib/db/schema";
import { standardEntries as entry } from "@/lib/db/ledgerEntries";
import type { UserScope } from "@/lib/db/scope";
import { withPaymentHistory } from "./paymentHistory";
import { buildMovements } from "@/lib/ledger/movements";
import {
  ratesByDateFor,
  valuationCurrencies,
  valuationDates,
} from "@/lib/ledger/valuation";
import type { LedgerData } from "@/types/ledger";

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
  today: string,
  where: SQL,
  options: {
    declaredCurrencies?: string[];
    displayCurrency?: string;
    allowEarliestFallback?: boolean;
  } = {},
): Promise<LedgerData> {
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
      currencies: user_settings.currencies,
      base_currency: user_settings.base_currency,
    })
    .from(user_settings);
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
    options.allowEarliestFallback,
  );
  return { movements: await withPaymentHistory(scope, movements), ratesByDate };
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
