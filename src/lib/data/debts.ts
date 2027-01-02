import { alias } from "drizzle-orm/pg-core";
import { debtPaymentRef } from "./debtImports";
import { and, desc, eq, gt, lt, ne, sql } from "drizzle-orm";

import { applyLinkedPayment, confirmLink, debtLinks } from "./debtReminders";
import type { DebtReminder } from "@/lib/schemas/debt";
import { fromMinor } from "@/lib/ledger/amounts";
import { ActionError } from "@/lib/actionError";
import {
  accountAccepts,
  parseAccountCurrencies,
} from "@/lib/accountCurrencies";
import { isSyncedSource, MANUAL_SOURCE } from "@/lib/constants/sources";
import { getScaleOf } from "@/lib/data/cryptoAssets";
import { sameEntries, postLedgerTransaction } from "@/lib/data/ledgerWrites";
import {
  accounts,
  ledger_accounts as account,
  ledger_debts as debt,
  ledger_debt_dues as dues,
  ledger_entries as entry,
  ledger_external_ids as refs,
} from "@/lib/db/schema";
import type { UserScope } from "@/lib/db/scope";
import {
  debtDraft,
  debtMinor,
  debtOpening,
  debtSummary,
  pendingDue,
} from "@/lib/ledger/debts";
import type { DebtPayment, NextDebtDue, OpenDebt } from "@/lib/schemas/debt";

function debtRows(scope: UserScope, id?: string) {
  return scope
    .select({
      id: account.id,
      key: account.key,
      creditor: account.name,
      currency: account.currency,
      known: debt.balance_known,
      openedOn: debt.opened_on,
      net: sql<string>`coalesce(sum(${entry.amount}), 0)::text`,
      paid: sql<string>`coalesce(sum(${entry.amount}) filter (where ${entry.amount} > 0), 0)::text`,
    })
    .from(debt, id ? eq(debt.account_id, id) : undefined)
    .innerJoin(
      account,
      and(eq(account.id, debt.account_id), eq(account.kind, "liability")),
    )
    .leftJoin(entry, eq(entry.account_id, account.id))
    .groupBy(account.id, debt.account_id);
}

function dueRows(scope: UserScope, id?: string) {
  return scope
    .select({
      account_id: dues.account_id,
      due_on: dues.due_on,
      origin: dues.origin,
      amount_minor: dues.amount_minor,
      paid: sql<string>`coalesce(sum(${entry.amount}), 0)::text`,
    })
    .from(dues, id ? eq(dues.account_id, id) : undefined)
    .leftJoin(
      entry,
      and(
        eq(entry.account_id, dues.account_id),
        eq(entry.debt_due_on, dues.due_on),
      ),
    )
    .groupBy(dues.user_id, dues.account_id, dues.due_on)
    .orderBy(dues.due_on);
}

export async function debtBalances(scope: UserScope) {
  const scaleOf = await getScaleOf();
  const rows = await debtRows(scope);
  const dates = Map.groupBy(await dueRows(scope), (item) => item.account_id);
  const debit = alias(entry, "debit");
  const payments = await scope
    .select({
      accountId: entry.account_id,
      id: entry.id,
      on: entry.occurred_on,
      minor: entry.amount,
      paymentRef: sql<string | null>`case when count(*) = 1 then min(${refs.external_id}) end`,
      source: sql<string | null>`min(${account.key})`,
    })
    .from(debt)
    .innerJoin(
      entry,
      and(eq(entry.account_id, debt.account_id), gt(entry.amount, 0)),
    )
    .leftJoin(
      refs,
      and(eq(refs.transaction_id, entry.transaction_id), debtPaymentRef),
    )
    .leftJoin(
      debit,
      and(eq(debit.transaction_id, entry.transaction_id), ne(debit.id, entry.id)),
    )
    .leftJoin(
      account,
      and(eq(account.id, debit.account_id), lt(debit.amount, 0), eq(account.kind, "asset")),
    )
    .groupBy(entry.id, entry.account_id, entry.occurred_on, entry.amount)
    .orderBy(desc(entry.occurred_on), desc(entry.id));
  const history = Map.groupBy(payments, (item) => item.accountId);
  const links = new Map(
    (await debtLinks(scope)).map((link) => [link.account_id, link]),
  );
  return rows
    .map((row) => {
      const link = links.get(row.id);
      return {
        ...debtSummary(
          row,
          dates.get(row.id) ?? [],
          scaleOf,
          history.get(row.id) ?? [],
        ),
        reminderId: link?.reminder_id,
        linkVersion: link?.version,
        installmentAmount:
          link && fromMinor(link.installment_minor, scaleOf(row.currency)),
      };
    })
    .sort(
      (a, b) =>
        (a.nextDue?.on ?? "z").localeCompare(b.nextDue?.on ?? "z") ||
        a.id.localeCompare(b.id),
    );
}

export async function linkReminder(scope: UserScope, input: DebtReminder) {
  const scaleOf = await getScaleOf();
  return scope.atomic(async (tx) => {
    const [row] = await debtRows(tx, input.debtId);
    const dates = await dueRows(tx, input.debtId);
    const last = dates.at(-1);
    const due = row && debtSummary(row, dates, scaleOf, []).nextDue;
    if (
      !row ||
      row.currency !== input.currency ||
      due?.on !== input.on ||
      due.amount !== input.amount ||
      last?.due_on !== input.on ||
      !last.amount_minor
    ) {
      throw new ActionError("Debt installment changed, reload and retry");
    }
    return confirmLink(tx, input, last.amount_minor);
  });
}

export async function openDebt(scope: UserScope, input: OpenDebt) {
  const { currency, creditor, requestId: key, openedOn } = input;
  const { initial, due } = debtOpening(input, await getScaleOf());
  return scope.atomic(async (tx) => {
    const [existing] = await tx
      .select({ id: account.id })
      .from(account, and(eq(account.kind, "liability"), eq(account.key, key)));
    if (existing) {
      const [row] = await debtRows(tx, existing.id);
      const first = (await dueRows(tx, existing.id)).find(
        (due) => due.origin !== "manual",
      );
      if (
        row &&
        row.currency === currency &&
        row.creditor === creditor &&
        row.openedOn === openedOn &&
        first?.due_on === input.nextDue?.on &&
        (first?.origin === "opening" ? first.amount_minor : null) === due &&
        (row.known ? Number(row.paid) - Number(row.net) : null) === initial
      ) {
        return existing.id;
      }
      throw new ActionError("Debt request already used");
    }
    const [created] = await tx
      .insert(account, { kind: "liability", key, currency, name: creditor })
      .returning({ id: account.id });
    await tx.insert(debt, {
      account_id: created.id,
      currency,
      opened_on: openedOn,
      balance_known: initial !== null,
    });
    if (input.nextDue) {
      await tx.insert(dues, {
        account_id: created.id,
        due_on: input.nextDue.on,
        amount_minor: due,
        origin: due === null ? "date_only" : "opening",
      });
    }
    if (initial) {
      await postLedgerTransaction(
        tx,
        debtDraft({ key, currency, creditor }, initial, openedOn),
      );
    }
    return created.id;
  });
}

async function checkSource(
  tx: UserScope,
  source: string,
  currency: string,
  previousAssetId?: string,
) {
  const [row] = await tx.selectFrom(accounts, eq(accounts.source, source));
  if (!row && source === MANUAL_SOURCE) return;
  if (!row && previousAssetId && !isSyncedSource(source)) {
    const [original] = await tx
      .select({ key: account.key })
      .from(
        account,
        and(
          eq(account.id, previousAssetId),
          eq(account.kind, "asset"),
          eq(account.currency, currency),
        ),
      );
    if (original?.key === source) return;
  }
  if (
    !row ||
    row.purpose ||
    isSyncedSource(source) ||
    !accountAccepts(parseAccountCurrencies(row.currency), currency)
  ) {
    throw new ActionError("Invalid payment account");
  }
}

export async function payDebt(scope: UserScope, input: DebtPayment) {
  const { debtId, occurredOn, source, currency } = input;
  const scaleOf = await getScaleOf();
  const amount = debtMinor(input.principal, currency, scaleOf);
  if (!amount) throw new ActionError("Payment must be positive");
  return scope.atomic(async (tx) => {
    const [row] = await debtRows(tx, debtId);
    if (!row || row.currency !== currency || occurredOn < row.openedOn) {
      throw new ActionError("Invalid debt payment");
    }
    const draft = debtDraft(row, amount, occurredOn, input);
    const [ref] = draft.externalRefs;
    const [existing] = await tx.selectFrom(
      refs,
      and(eq(refs.origin, ref.origin), eq(refs.external_id, ref.externalId)),
    );
    const [link] = await debtLinks(tx, debtId);
    const balance = row.known ? -Number(row.net) : null;
    let previous = 0;
    let previousAssetId: string | undefined;
    if (existing) {
      const entries = await tx.selectFrom(
        entry,
        eq(entry.transaction_id, existing.transaction_id),
      );
      if (await sameEntries(tx, entries, draft.lines)) {
        return existing.transaction_id;
      }
      if (link) throw new ActionError("Cannot revise a linked installment");
      if (!input.replacesEntryId)
        throw new ActionError("Payment request already used");
      const prior = entries.find(
        (entry) =>
          entry.id === input.replacesEntryId && entry.account_id === debtId,
      );
      if (entries.length !== 2 || !prior || prior.amount <= 0)
        throw new ActionError("Payment changed, reload and retry");
      if (
        input.expectedBalance !== undefined &&
        input.expectedBalance !==
          (balance === null ? null : fromMinor(balance, scaleOf(currency)))
      )
        throw new ActionError("Balance changed, reload and retry");
      previous = prior.amount;
      previousAssetId = entries.find((line) => line.amount < 0)?.account_id;
      draft.lines[1].debtDueOn = prior.debt_due_on;
    } else if (input.replacesEntryId) {
      throw new ActionError("Payment not found");
    } else {
      if (input.linkVersion !== link?.version)
        throw new ActionError("Payment changed, reload and retry");
    }
    if (balance !== null && amount - previous > balance) {
      throw new ActionError("Payment exceeds the outstanding balance");
    }
    await checkSource(tx, source, currency, previousAssetId);
    if (!existing) {
      const dates = await dueRows(tx, debtId);
      draft.lines[1].debtDueOn = dates.at(-1)?.due_on;
      if (link) {
        const due = pendingDue(dates);
        const scheduled = dates.at(-1)?.amount_minor;
        if (!scheduled || !due?.minor || due.on !== draft.lines[1].debtDueOn)
          throw new ActionError("No linked installment due");
        await applyLinkedPayment(
          tx,
          link,
          {
            scheduled,
            on: due.on,
            minor: Math.min(due.minor, balance ?? due.minor),
          },
          amount,
          balance === null ? null : balance - amount,
          occurredOn,
          scaleOf(currency),
        );
      }
    }
    return postLedgerTransaction(tx, draft, {
      replaceId: existing?.transaction_id,
      debtEntryId: input.replacesEntryId,
    });
  });
}

export async function setNextDebtDue(scope: UserScope, input: NextDebtDue) {
  const { debtId, currency, on } = input;
  const amount = debtMinor(input.amount, currency, await getScaleOf());
  return scope.atomic(async (tx) => {
    const [row] = await debtRows(tx, debtId);
    if (!row || row.currency !== currency)
      throw new ActionError("Debt not found");
    const dates = await dueRows(tx, debtId);
    const last = dates.at(-1);
    const existing = dates.find((due) => due.due_on === on);
    if (existing?.amount_minor === amount) return debtId;
    if (existing?.amount_minor === null) {
      if (row.known && amount > Number(row.paid) - Number(row.net))
        throw new ActionError("Payment due exceeds the opening balance");
      await tx.update(
        dues,
        { amount_minor: amount },
        and(eq(dues.account_id, debtId), eq(dues.due_on, on)),
      );
      return debtId;
    }
    if ((last && on <= last.due_on) || pendingDue(dates))
      throw new ActionError("The previous installment must be paid first");
    if (row.known && amount > -Number(row.net))
      throw new ActionError("Payment due exceeds the outstanding balance");
    await tx.insert(dues, {
      account_id: debtId,
      due_on: on,
      amount_minor: amount,
      origin: "manual",
    });
    return debtId;
  });
}
