import {
  and,
  eq,
  inArray,
  isNull,
  like,
  notExists,
  notLike,
} from "drizzle-orm";

import type { CsvDraft } from "@/lib/csv/ledgerDraft";
import { storageScale } from "@/lib/constants/currencies";
import {
  ledger_accounts as account,
  ledger_entries as entry,
  ledger_external_ids as ref,
  ledger_transactions as transaction,
  sheet_import_rows as log,
  sheet_imports as imports,
} from "@/lib/db/schema";
import type { UserScope } from "@/lib/db/scope";
import type { CandidateMatch } from "@/lib/imageExtract";
import { fromMinor } from "@/lib/ledger/amounts";

export const debtPaymentRef = and(
  eq(ref.origin, "debt"),
  like(ref.external_id, "payment:%"),
);

export async function debtPaymentsForImport(
  scope: UserScope,
  source: string,
  dates: string[],
  used: Set<string>,
) {
  const linkedDebit = scope
    .select({ id: ref.transaction_id })
    .from(
      ref,
      and(
        eq(ref.transaction_id, entry.transaction_id),
        eq(ref.origin, source),
        notLike(ref.external_id, "payment:%"),
      ),
    );
  const activeImports = scope
    .select({ id: imports.id })
    .from(imports, and(eq(imports.source, source), isNull(imports.undone_at)));
  const rows =
    source && dates.length
      ? await scope
          .select({
            id: entry.transaction_id,
            occurredOn: entry.occurred_on,
            currency: entry.currency,
            minor: entry.amount,
            note: transaction.note,
            sheetId: log.external_id,
          })
          .from(
            entry,
            and(
              inArray(entry.occurred_on, [...new Set(dates)]),
              notExists(linkedDebit),
            ),
          )
          .leftJoin(
            log,
            and(
              eq(log.matched_transaction_id, entry.transaction_id),
              eq(log.status, "duplicate"),
              inArray(log.import_id, activeImports),
            ),
          )
          .innerJoin(
            account,
            and(
              eq(account.id, entry.account_id),
              eq(account.key, source),
              eq(account.kind, "asset"),
            ),
          )
          .innerJoin(
            ref,
            and(eq(ref.transaction_id, entry.transaction_id), debtPaymentRef),
          )
          .innerJoin(transaction, eq(transaction.id, entry.transaction_id))
          .orderBy(log.external_id, entry.transaction_id)
      : [];
  const byDay = Map.groupBy(rows, (row) => row.occurredOn);
  return (
    day: string,
    currency: string,
    minor: number,
    description: string | null,
    sheetId?: string,
  ): CandidateMatch | undefined => {
    const name = description?.trim().toLowerCase();
    if (!name) return;
    const match = byDay
      .get(day)
      ?.find(
        (row) =>
          !used.has(row.id) &&
          (!row.sheetId || row.sheetId === sheetId) &&
          row.currency === currency &&
          row.minor === -minor &&
          row.note?.trim().toLowerCase() === name,
      );
    if (!match) return;
    used.add(match.id);
    return {
      id: match.id,
      source,
      occurredOn: day,
      currency,
      amount: fromMinor(minor, storageScale(currency)),
      kind: "expense",
      note: match.note,
      synced: false,
    };
  };
}

export async function matchCsvDebtPayments(
  scope: UserScope,
  source: string,
  batch: CsvDraft[],
  taken: Set<string>,
) {
  const matchPayment = await debtPaymentsForImport(
    scope,
    source,
    batch.map(({ draft }) => draft.occurredOn),
    new Set(),
  );
  const links = [];
  for (const {
    draft,
    externalIds: [id],
  } of batch) {
    if (taken.has(id)) continue;
    const debit = draft.lines.find(
      (line) =>
        line.account.kind === "asset" &&
        line.role === "amount" &&
        line.amount < 0,
    );
    if (!debit) continue;
    const match = matchPayment(
      debit.occurredOn,
      debit.account.currency,
      -debit.amount,
      draft.note,
    );
    if (!match) continue;
    links.push({ transaction_id: match.id, origin: source, external_id: id });
    taken.add(id);
  }
  if (links.length) await scope.insert(ref, links);
}
