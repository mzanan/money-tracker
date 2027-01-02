"use client";

import { useState } from "react";

import { useHistoryClose } from "@/hooks/useHistoryClose";
import { useServerAction } from "@/hooks/useServerAction";
import { mergeTransactions } from "@/lib/actions/transactions";
import { matchAction } from "@/lib/ledger/matching";
import { useSelection } from "@/hooks/useSelection";
import type { RowFacts } from "@/types/ledger";

export function useMergeBar() {
  const { txSelectMode, selectedTxs, setTxSelectMode } = useSelection();
  const [choosing, setChoosing] = useState(false);
  const [markingTransfer, setMarkingTransfer] = useState(false);
  const { run, pending } = useServerAction();

  const [first, second] = selectedTxs;
  const action = matchAction(first, second);
  const canResolve = action === "duplicate";
  const canMarkTransfer = action === "transfer";
  const expenseTx =
    canMarkTransfer && first.kind === "expense" ? first : second;
  const incomeTx = canMarkTransfer && first.kind === "expense" ? second : first;

  useHistoryClose(choosing || markingTransfer, () => {
    setChoosing(false);
    setMarkingTransfer(false);
  });

  function keep(keepTx: RowFacts, removeTx: RowFacts) {
    run(() => mergeTransactions(keepTx.id, removeTx.id), {
      success: "Unified into one transaction",
      onSuccess: () => {
        setChoosing(false);
        setTxSelectMode(false);
      },
    });
  }

  return {
    txSelectMode,
    selectedTxs,
    setTxSelectMode,
    choosing,
    setChoosing,
    markingTransfer,
    setMarkingTransfer,
    pending,
    canResolve,
    first,
    second,
    canMarkTransfer,
    expenseTx,
    incomeTx,
    keep,
  };
}
