import { and, eq, lte, sql } from "drizzle-orm";
import {
  accountAccepts,
  parseAccountCurrencies,
} from "@/lib/accountCurrencies";
import { ActionError } from "@/lib/actionError";
import {
  DEFAULT_BASE_CURRENCY,
  storageScale,
} from "@/lib/constants/currencies";
import { MANUAL_SOURCE } from "@/lib/constants/sources";
import { getScaleOf } from "@/lib/data/cryptoAssets";
import { inWindow, readWindow } from "@/lib/data/ledgerWindow";
import { standardEntries as entry } from "@/lib/db/ledgerEntries";
import {
  accounts,
  emergency_reserves as targets,
  emergency_spending as spending,
  ledger_accounts as asset,
  ledger_external_ids as ref,
  user_settings,
} from "@/lib/db/schema";
import { forUser, type UserScope } from "@/lib/db/scope";
import { EXTERNAL_ID_PREFIX } from "@/lib/externalIds";
import { fromMinor, toMinor } from "@/lib/ledger/amounts";
import { emergencyFund, spendingMonths } from "@/lib/ledger/emergencyFund";
import type { FundSetting } from "@/lib/schemas/emergencyFund";

export async function saveFundSetting(userId: string, setting: FundSetting) {
  const { currency, amount } = setting;
  const scaleOf = await getScaleOf();
  const amount_minor =
    amount === null ? null : toMinor(amount, scaleOf(currency));
  return forUser(userId).transaction(async (scope) => {
    if (setting.kind === "monthly") {
      if (amount_minor === null) {
        await scope.delete(spending);
        return;
      }
      const values = { currency, amount_minor };
      await scope
        .insert(spending, values)
        .onConflictDoUpdate({ target: spending.user_id, set: values });
      return;
    }
    const { source } = setting;
    if (amount_minor === null) {
      await scope.delete(
        targets,
        and(eq(targets.source, source), eq(targets.currency, currency)),
      );
      return;
    }
    const [account] = await scope.selectFrom(
      accounts,
      eq(accounts.source, source),
    );
    if (
      account?.purpose ||
      !accountAccepts(
        parseAccountCurrencies(account?.currency ?? null),
        currency,
      )
    )
      throw new ActionError("Invalid reserve account");
    if (!account && source !== MANUAL_SOURCE) {
      const [found] = await scope
        .select({ id: asset.id })
        .from(
          asset,
          and(
            eq(asset.kind, "asset"),
            eq(asset.key, source),
            eq(asset.currency, currency),
          ),
        );
      if (!found) throw new ActionError("Unknown reserve account");
    }
    await scope
      .insert(targets, { currency, source, amount_minor })
      .onConflictDoUpdate({
        target: [targets.user_id, targets.source, targets.currency],
        set: { amount_minor },
      });
  });
}

async function reserveBalances(scope: UserScope, today: string) {
  const rows = await scope
    .select({
      source: targets.source,
      currency: targets.currency,
      target: targets.amount_minor,
      balance: sql<string | null>`sum(${entry.amount})::text`,
      hasOpening: sql<boolean>`bool_or(${ref.external_id} is not null)`,
      held: accounts.purpose,
    })
    .from(targets)
    .leftJoin(accounts, eq(accounts.source, targets.source))
    .leftJoin(
      asset,
      and(
        eq(asset.kind, "asset"),
        eq(asset.key, targets.source),
        eq(asset.currency, targets.currency),
      ),
    )
    .leftJoin(
      entry,
      and(eq(entry.account_id, asset.id), lte(entry.occurred_on, today)),
    )
    .leftJoin(
      ref,
      and(
        eq(ref.transaction_id, entry.transaction_id),
        eq(ref.origin, targets.source),
        eq(
          ref.external_id,
          sql`${EXTERNAL_ID_PREFIX.opening} || ${targets.currency}`,
        ),
      ),
    )
    .groupBy(
      targets.user_id,
      targets.source,
      targets.currency,
      accounts.purpose,
    )
    .orderBy(targets.source, targets.currency);
  return rows.map(({ source, currency, target, balance, hasOpening, held }) => {
    const minor = Number(balance);
    return {
      source,
      currency,
      target,
      balance:
        !held && hasOpening && balance !== null && Number.isSafeInteger(minor)
          ? minor
          : null,
    };
  });
}

export async function readEmergencyFund(userId: string, today: string) {
  await getScaleOf();
  return forUser(userId).snapshot(async (scope) => {
    const [settings] = await scope
      .select({ currency: user_settings.base_currency })
      .from(user_settings);
    const currency = settings?.currency ?? DEFAULT_BASE_CURRENCY;
    const [override] = await scope.selectFrom(spending);
    const manual = override
      ? {
          currency: override.currency,
          amount: fromMinor(
            override.amount_minor,
            storageScale(override.currency),
          ),
        }
      : null;
    const reserves = await reserveBalances(scope, today);
    const months = spendingMonths(today);
    const data = await readWindow(
      scope,
      today,
      inWindow(scope, months[0], months[2]),
      { displayCurrency: manual?.currency, allowEarliestFallback: false },
    );
    return emergencyFund(reserves, manual, data, currency, today);
  });
}
