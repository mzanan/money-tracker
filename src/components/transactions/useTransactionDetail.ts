"use client";

import { useMemo } from "react";

import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { transactionDetail } from "@/lib/transactionDetail";
import type { Movement } from "@/types/ledger";

export function useTransactionDetail(movement: Movement) {
  const labels = useAccountLabels();
  const { mask } = useHideAmounts();
  const detail = useMemo(
    () => transactionDetail(movement, labels),
    [movement, labels],
  );
  return { detail, mask };
}
