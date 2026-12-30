"use server";

import { revalidatePath } from "next/cache";

import { actionErrorMessage } from "@/lib/actionErrorMessage";
import { MANUAL_SOURCE } from "@/lib/constants/sources";
import { forUser } from "@/lib/db/scope";
import {
  acquireCsvImportLock,
  releaseCsvImportLock,
} from "@/lib/data/csvImportLocks";
import type { CsvRow } from "@/lib/csv/types";
import {
  csvDraft,
  postableCsvDrafts,
  uniqueCsvDrafts,
  type CsvDraft,
} from "@/lib/csv/ledgerDraft";
import { prepareCsvReplacement } from "@/lib/data/csvPayments";
import { getLastEntryDate } from "@/lib/data/sources";
import {
  deleteLedgerTransactions,
  existingExternalIds,
  postLedgerTransactions,
} from "@/lib/data/ledgerWrites";
import { matchCsvDebtPayments } from "@/lib/data/debtImports";
import { getScaleOf } from "@/lib/data/cryptoAssets";
import { isSyncable } from "@/lib/integrations";
import { getUser } from "@/lib/session";

import type { ActionResult } from "./transactions";

export interface CsvImportInput {
  source: string;
  rows: CsvRow[];
  replace?: boolean;
  reviewedSheet?: boolean;
}

const REPLACE_LOCK_STALE_MS = 10 * 60 * 1000;
const BATCH_SIZE = 500;

async function acquireReplaceLock(
  userId: string,
  source: string,
): Promise<string | null> {
  const staleBefore = new Date(
    Date.now() - REPLACE_LOCK_STALE_MS,
  ).toISOString();
  return acquireCsvImportLock(userId, source, staleBefore);
}

export async function getLastImportDate(
  source: string,
): Promise<ActionResult<{ date: string | null }>> {
  const normalized = source.trim().toLowerCase();
  if (!normalized) return { ok: true, data: { date: null } };

  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  return {
    ok: true,
    data: { date: await getLastEntryDate(user.id, normalized) },
  };
}

export async function importCsvRows(
  input: CsvImportInput,
): Promise<
  ActionResult<{ imported: number; skipped: number; errors: number }>
> {
  const source = input.source.trim().toLowerCase();
  if (!source) {
    return { ok: false, error: "Account name is required" };
  }
  if (source === MANUAL_SOURCE) {
    return { ok: false, error: "Account name 'manual' is reserved" };
  }
  if (isSyncable(source)) {
    return {
      ok: false,
      error: `Account name '${source}' is reserved for an API integration`,
    };
  }
  if (input.rows.length === 0) {
    return { ok: false, error: "No rows to import" };
  }

  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const scaleOf = await getScaleOf();
  let errors = 0;
  const drafts: CsvDraft[] = [];
  for (const row of input.rows) {
    const built = csvDraft(row, source, scaleOf);
    if (built) drafts.push(built);
    else errors += 1;
  }

  if (input.replace && errors > 0) {
    return {
      ok: false,
      error: `Invalid rows: ${errors}. Nothing was replaced.`,
    };
  }

  let lockToken: string | null = null;
  if (input.replace) {
    try {
      lockToken = await acquireReplaceLock(user.id, source);
    } catch (error) {
      return {
        ok: false,
        error: `Could not start replace import: ${actionErrorMessage(
          error,
          "unknown error",
        )}`,
      };
    }
    if (!lockToken) {
      return {
        ok: false,
        error: `A replace import for '${source}' is already in progress. Wait for it to finish and try again.`,
      };
    }
  }

  let imported: number;
  try {
    const unique = uniqueCsvDrafts(drafts);
    imported = await forUser(user.id).transaction(async (tx) => {
      const stale = input.replace
        ? await prepareCsvReplacement(tx, source, drafts)
        : [];
      let count = 0;
      for (let i = 0; i < unique.length; i += BATCH_SIZE) {
        const batch = unique.slice(i, i + BATCH_SIZE);
        const taken = await existingExternalIds(
          tx,
          source,
          batch.flatMap(({ externalIds }) => externalIds),
        );
        if (!input.reviewedSheet)
          await matchCsvDebtPayments(tx, source, batch, taken);
        await postLedgerTransactions(
          tx,
          batch.flatMap((item) =>
            postableCsvDrafts(item, taken).map((draft) => ({ draft })),
          ),
        );
        count += batch.filter(
          ({ externalIds }) => !taken.has(externalIds[0]),
        ).length;
      }
      await deleteLedgerTransactions(tx, stale);
      return count;
    });
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Import failed. No changes were saved."),
    };
  } finally {
    if (input.replace && lockToken) {
      await releaseCsvImportLock(user.id, source, lockToken);
    }
  }

  const skipped = drafts.length - imported;
  revalidatePath("/", "layout");

  return { ok: true, data: { imported, skipped, errors } };
}
