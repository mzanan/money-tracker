"use client";

import { useState } from "react";

import { useMediaQuery } from "@/hooks/useMediaQuery";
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
  const mobile = useMediaQuery("(width < 64rem)");
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState<string | null>(null);
  const [asExpense, setAsExpense] = useState(false);
  const { origins, retained, initial } = withdrawalSourceOptions(
    accounts,
    source,
    origin,
  );
  const active = mobile && open;
  const options = [...draft.entryTypes];
  if (mobile && !options.includes("withdrawal")) options.push("withdrawal");

  function select(type: EntryType) {
    if (mobile && type === "withdrawal") {
      setOrigin(initial);
      setOpen(true);
      return;
    }
    setOpen(false);
    if (type !== draft.entryType) draft.setEntryType(type);
  }

  return {
    active,
    origin: retained,
    origins,
    setOrigin,
    asExpense,
    setAsExpense,
    options,
    select,
  };
}
