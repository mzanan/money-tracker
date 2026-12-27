"use client";

import { useMemo, useState } from "react";
import { addDays, format, parseISO } from "date-fns";

import { useRatesByDate } from "@/hooks/useRatesByDate";
import { DAY_LABEL_FORMAT, dayOfMonth, monthBounds } from "@/lib/dates";
import { dayTotalsList } from "@/lib/ledger/days";
import { movementAmount } from "@/lib/ledger/scope";
import { useSettings } from "@/hooks/useSettings";

import type { MovementScope } from "@/lib/ledger/scope";
import type { Movement } from "@/types/ledger";
import { useDisplayCurrency } from "./useDisplayCurrency";

interface Args {
  yearMonth: string;
  movements: Movement[];
  scope: MovementScope;
  today: string;
  changingMonth: boolean;
  hasOlderMonth: boolean;
  hasNewerMonth: boolean;
  onShiftMonth: (delta: number) => void;
}

export function useDaySpend({
  yearMonth,
  movements,
  scope,
  today,
  changingMonth,
  hasOlderMonth,
  hasNewerMonth,
  onShiftMonth,
}: Args) {
  const ratesByDate = useRatesByDate();
  const displayCurrency = useDisplayCurrency(movements, scope, ratesByDate);
  const baseCurrency = useSettings().base_currency;

  const [monthStart, monthEnd] = monthBounds(yearMonth);
  const todayInMonth = today >= monthStart && today <= monthEnd;

  const byDay = useMemo(() => {
    const map = new Map<
      string,
      { expense: number; income: number; count: number }
    >();
    const days = dayTotalsList(movements, {
      scope,
      currency: displayCurrency,
      ratesByDate,
    });
    for (const day of days) {
      if (day.date < monthStart || day.date > monthEnd) continue;
      const expenseCount = day.movements.filter(
        (movement) =>
          movementAmount(movement, scope, baseCurrency, ratesByDate).kind ===
          "expense",
      ).length;
      map.set(day.date, {
        expense: day.expense,
        income: day.income,
        count: expenseCount,
      });
    }
    return map;
  }, [
    movements,
    scope,
    displayCurrency,
    ratesByDate,
    baseCurrency,
    monthStart,
    monthEnd,
  ]);

  const daysInMonth = useMemo(() => {
    const out: string[] = [];
    let cursor = parseISO(monthStart);
    const end = parseISO(monthEnd);
    while (cursor <= end) {
      out.push(format(cursor, "yyyy-MM-dd"));
      cursor = addDays(cursor, 1);
    }
    return out;
  }, [monthStart, monthEnd]);

  const maxExpense = useMemo(() => {
    let max = 0;
    for (const d of byDay.values()) if (d.expense > max) max = d.expense;
    return max;
  }, [byDay]);

  const [rawSelectedDate, setSelectedDate] = useState<string | null>(null);

  const selectedDate = useMemo(() => {
    if (
      rawSelectedDate &&
      rawSelectedDate >= monthStart &&
      rawSelectedDate <= monthEnd
    ) {
      return rawSelectedDate;
    }
    if (todayInMonth) return today;
    const activity = Array.from(byDay.keys())
      .filter((d) => d >= monthStart && d <= monthEnd)
      .sort();
    return activity[activity.length - 1] ?? monthEnd;
  }, [rawSelectedDate, monthStart, monthEnd, todayInMonth, today, byDay]);

  const selected = byDay.get(selectedDate);
  const expense = selected?.expense ?? 0;
  const income = selected?.income ?? 0;
  const count = selected?.count ?? 0;

  const canPrev = selectedDate > monthStart || hasOlderMonth;
  const canNext = todayInMonth
    ? selectedDate < today
    : selectedDate < monthEnd || hasNewerMonth;

  function shift(delta: number) {
    if (changingMonth) return;
    const next = format(addDays(parseISO(selectedDate), delta), "yyyy-MM-dd");
    if (next < monthStart) {
      if (!hasOlderMonth) return;
      setSelectedDate(next);
      onShiftMonth(-1);
      return;
    }
    if (next > monthEnd) {
      if (!hasNewerMonth) return;
      setSelectedDate(next);
      onShiftMonth(1);
      return;
    }
    if (todayInMonth && next > today) return;
    setSelectedDate(next);
  }

  const isToday = selectedDate === today;
  const dayLabel = isToday
    ? "Today"
    : format(parseISO(selectedDate), DAY_LABEL_FORMAT);

  return {
    displayCurrency,
    selectedDate,
    setSelectedDate,
    expense,
    income,
    count,
    daysInMonth,
    byDay,
    maxExpense,
    todayInMonth,
    today,
    todayDay: dayOfMonth(today),
    canPrev: canPrev && !changingMonth,
    canNext: canNext && !changingMonth,
    shift,
    dayLabel,
  };
}
