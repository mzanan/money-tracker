import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";

import { accountCurrencyErrorIn, type CurrencyCheck } from "./accounts";
import { hasLedgerTransactions } from "./ledgerReads";
import { ActionError } from "@/lib/actionError";
import { ledger_transactions, manual_submissions } from "@/lib/db/schema";
import type { UserScope } from "@/lib/db/scope";
import type { LedgerDraft } from "@/lib/ledger/posting";
import { postLedgerTransaction } from "./ledgerWrites";

type Submission = { submissionId: string };

export async function saveManualSubmission(
  scope: UserScope,
  input: Submission,
  post: (tx: UserScope) => Promise<string>,
) {
  const { submissionId, ...payload } = input;
  const hash = createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
  return scope.atomic(async (tx) => {
    const [saved] = await tx.selectFrom(
      manual_submissions,
      eq(manual_submissions.request_id, submissionId),
    );
    if (saved) {
      if (saved.input_hash !== hash)
        throw new ActionError(
          "Already saved with different details. Check your transactions before adding another.",
        );
      const [transaction] = await tx
        .select({ id: ledger_transactions.id })
        .from(
          ledger_transactions,
          eq(ledger_transactions.id, saved.transaction_id),
        );
      if (!transaction)
        throw new ActionError(
          "This transaction was already removed. Start a new entry.",
        );
      return {
        id: transaction.id,
        firstEntry: saved.first_entry,
        replayed: true,
      };
    }
    const firstEntry = !(await hasLedgerTransactions(tx));
    const id = await post(tx);
    await tx.insert(manual_submissions, {
      request_id: submissionId,
      input_hash: hash,
      transaction_id: id,
      first_entry: firstEntry,
    });
    return { id, firstEntry, replayed: false };
  });
}

export function postManualDraft(
  scope: UserScope,
  input: Submission,
  draft: LedgerDraft,
  { id, checks }: { id: string; checks?: CurrencyCheck[] },
) {
  return saveManualSubmission(scope, input, async (tx) => {
    if (checks) {
      const error = await accountCurrencyErrorIn(tx, checks);
      if (error) throw new ActionError(error);
    }
    return postLedgerTransaction(tx, draft, { id });
  });
}
