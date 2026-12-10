"use client";

import { useState } from "react";

import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useSettings, useToday } from "@/hooks/useSettings";
import { formatDayLong } from "@/lib/dates";
import {
  dayEntryCount,
  dayTotalLabels,
  type DayTotals,
} from "@/lib/ledger/days";

interface Props {
  day: DayTotals;
  defaultOpen: boolean;
  open?: boolean;
  onToggle?: () => void;
  title?: string;
  currency?: string;
}

export function useDayGroup({
  day,
  defaultOpen,
  open: openProp,
  onToggle,
  title,
  currency,
}: Props) {
  const settings = useSettings();
  const today = useToday();
  const { mask } = useHideAmounts();
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const count = dayEntryCount(day);
  const totals = dayTotalLabels(day, currency ?? settings.base_currency);

  return {
    open: openProp ?? internalOpen,
    toggle: onToggle ?? (() => setInternalOpen((current) => !current)),
    label: title ?? formatDayLong(day.date, today),
    countLabel: count === 1 ? "1 entry" : `${count} entries`,
    incomeLabel: totals.income && mask(totals.income),
    expenseLabel: totals.expense && mask(totals.expense),
  };
}
