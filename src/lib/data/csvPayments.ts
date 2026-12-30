import { and, eq } from "drizzle-orm";
import { ActionError } from "@/lib/actionError";
import type { CsvDraft } from "@/lib/csv/ledgerDraft";
import { ledger_external_ids as refs } from "@/lib/db/schema";
import type { UserScope } from "@/lib/db/scope";
import { isCsvExternalId } from "@/lib/externalIds";
import type { LedgerDraft } from "@/lib/ledger/posting";
import { sourcesOf } from "@/lib/ledger/movements";
import {
  existingExternalIds,
  getLedgerRecords,
  type LedgerRecord,
} from "./ledgerWrites";
import { paymentHistory } from "./paymentHistory";
import { csvTransactionRefs } from "./sources";

function paymentKey({ draft }: { draft: LedgerDraft }) {
  const lines = draft.lines
    .map(({ account, role, amount, occurredOn }) =>
      JSON.stringify([
        account.kind,
        account.key,
        account.currency,
        role,
        amount,
        occurredOn,
      ]),
    )
    .sort();
  return JSON.stringify([draft.occurredOn, draft.note, lines]);
}

function indexReplacement(rows: CsvDraft[]) {
  const byRef = new Map<string, CsvDraft>();
  for (const row of rows) {
    for (const id of row.externalIds) {
      const prior = byRef.get(id);
      if (
        prior &&
        (prior.externalIds[0] !== row.externalIds[0] ||
          paymentKey(prior) !== paymentKey(row))
      ) {
        throw new ActionError(
          "The CSV uses one ID for different transactions. Nothing was replaced.",
        );
      }
      byRef.set(id, row);
    }
  }
  return byRef;
}

function missingPayment(): never {
  throw new ActionError(
    "Include the original bill expense exactly once in the CSV. Nothing was replaced.",
  );
}

async function replacementCandidates(
  tx: UserScope,
  source: string,
  byRef: ReadonlyMap<string, CsvDraft>,
) {
  const csvRefs = await csvTransactionRefs(tx, source);
  const ids = [...new Set(csvRefs.map((ref) => ref.transaction_id))];
  const { reversed } = await paymentHistory(tx, ids);
  const kept = new Set<string>();
  const protectedIds = new Set(reversed.keys());
  for (const ref of csvRefs) {
    if (byRef.has(ref.external_id)) kept.add(ref.transaction_id);
    if (ref.reminder) protectedIds.add(ref.transaction_id);
  }

  const records = await getLedgerRecords(
    tx,
    ids.filter((id) => !kept.has(id) || protectedIds.has(id)),
  );
  const stale: LedgerRecord[] = [];
  for (const record of records.values()) {
    if (!sourcesOf(record.movement).every((key) => key === source)) continue;
    if (!kept.has(record.movement.id)) {
      stale.push(record);
      continue;
    }
    for (const ref of record.draft.externalRefs) {
      if (ref.origin !== source || !isCsvExternalId(ref.externalId)) continue;
      const row = byRef.get(ref.externalId);
      if (!row || paymentKey(row) !== paymentKey(record)) missingPayment();
    }
  }
  return { stale, protectedIds };
}

export async function prepareCsvReplacement(
  tx: UserScope,
  source: string,
  rows: CsvDraft[],
) {
  const byRef = indexReplacement(rows);
  const { stale, protectedIds } = await replacementCandidates(
    tx,
    source,
    byRef,
  );
  if (!stale.length) return [];
  if (!protectedIds.size) return stale.map((record) => record.movement.id);
  const taken = await existingExternalIds(tx, source, [...byRef.keys()]);
  const incoming = Map.groupBy(
    [...byRef]
      .filter(
        ([id, row]) =>
          id === row.externalIds[0] &&
          !row.externalIds.some((ref) => taken.has(ref)),
      )
      .map(([, row]) => row),
    paymentKey,
  );
  const previous = Map.groupBy(stale, paymentKey);
  const remove: string[] = [];
  for (const record of stale) {
    const { id } = record.movement;
    if (!protectedIds.has(id)) {
      remove.push(id);
      continue;
    }
    const key = paymentKey(record);
    const matches = incoming.get(key);
    if (previous.get(key)?.length !== 1 || matches?.length !== 1)
      missingPayment();
    const old = record.draft.externalRefs
      .filter((ref) => ref.origin === source && isCsvExternalId(ref.externalId))
      .map((ref) => ref.externalId)
      .sort();
    const next = matches[0].externalIds;
    if (old.length !== next.length)
      throw new ActionError(
        "Payment references changed. Nothing was replaced.",
      );
    for (const [i, oldId] of old.entries()) {
      await tx.update(
        refs,
        { external_id: next[i] },
        and(
          eq(refs.origin, source),
          eq(refs.transaction_id, id),
          eq(refs.external_id, oldId),
        ),
      );
    }
  }
  return remove;
}
