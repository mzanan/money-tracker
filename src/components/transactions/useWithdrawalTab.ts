"use client";

import { useState } from "react";

import { withdrawalSourceOptions } from "@/lib/constants/sources";
import type { EntryType } from "@/lib/entryTypes";

export function useWithdrawalTab(
  source: string,
  accounts: string[],
  draft: {
    entryType: EntryType;
    entryTypes: EntryType[];
    setEntryType: (type: EntryType) => void;
  },
) {
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState<string | null>(null);
  const [asExpense, setAsExpense] = useState(false);
  const { origins, retained, initial } = withdrawalSourceOptions(
    accounts,
    source,
    origin,
  );
  const options = [...draft.entryTypes];
  if (!options.includes("withdrawal")) options.push("withdrawal");

  function select(type: EntryType) {
    if (type === "withdrawal") {
      setOrigin(initial);
      setOpen(true);
      return;
    }
    setOpen(false);
    if (type !== draft.entryType) draft.setEntryType(type);
  }

  return {
    active: open,
    origin: retained,
    origins,
    setOrigin,
    asExpense,
    setAsExpense,
    options,
    select,
  };
}
