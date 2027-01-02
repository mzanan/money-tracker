"use client";

import { useLayoutEffect, useState } from "react";
import { useLedgerSession } from "@/components/providers/ledgerSession";
import {
  readExpenseDraft,
  writeExpenseDraft,
  type ExpenseFields,
} from "@/lib/expenseDraft";
import { toast } from "sonner";

export function useAddEntryPanel(initialSource: string, expense: boolean) {
  const session = useLedgerSession();
  const [draft] = useState(() =>
    expense ? readExpenseDraft(session) : undefined,
  );
  const [source, onSourceChange] = useState(
    draft?.fields.source ?? initialSource,
  );
  return { draft, session, source, onSourceChange };
}

export function useSaveDraft(
  session: string,
  fields: ExpenseFields,
  locked: boolean,
) {
  const snapshot = JSON.stringify(fields);
  useLayoutEffect(() => {
    if (!session || locked) return;
    const value: ExpenseFields = JSON.parse(snapshot);
    const hasData =
      value.amount ||
      value.description.trim() ||
      value.tagsInput ||
      value.fee ||
      value.repeat;
    const previous = readExpenseDraft(session);
    if (previous?.request || JSON.stringify(previous?.fields) === snapshot)
      return;
    if (
      !writeExpenseDraft(
        session,
        hasData ? { fields: value, savedAt: Date.now() } : undefined,
      ) &&
      hasData
    )
      toast.error("Can't keep this draft if you close the form.", {
        id: "draft-unavailable",
      });
  }, [session, snapshot, locked]);
}
