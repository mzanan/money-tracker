"use client";

import { useState } from "react";

import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useSettings, useToday } from "@/hooks/useSettings";
import { formatMoney } from "@/lib/currency";
import { formatDayLong } from "@/lib/dates";
import type { DayTotals } from "@/lib/ledger/days";

const MIN_VISIBLE_TOTAL = 0.005;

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
  const totalsCurrency = currency ?? settings.base_currency;
  const count = day.movements.length + day.pairs.length * 2;

  return {
    open: openProp ?? internalOpen,
    toggle: onToggle ?? (() => setInternalOpen((current) => !current)),
    label: title ?? formatDayLong(day.date, today),
    countLabel: count === 1 ? "1 entry" : `${count} entries`,
    incomeLabel:
      day.income < MIN_VISIBLE_TOTAL
        ? null
        : mask(`+${formatMoney(day.income, totalsCurrency)}`),
    expenseLabel:
      day.expense < MIN_VISIBLE_TOTAL
        ? null
        : mask(`-${formatMoney(day.expense, totalsCurrency)}`),
  };
}
