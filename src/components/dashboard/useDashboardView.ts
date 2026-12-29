"use client";

import type { DashboardDebt } from "@/lib/ledger/dashboardDebts";
import type { DashboardFund } from "@/lib/ledger/emergencyFund";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useHeldSources } from "@/hooks/useHeldAccounts";
import { useRatesByDate } from "@/hooks/useRatesByDate";
import { useSettings, useToday } from "@/hooks/useSettings";
import { ALL_SOURCES } from "@/lib/constants/sources";
import {
  effectiveYearMonth,
  forwardMonthCap,
  newestYearMonthFrom,
  shiftYearMonth,
} from "@/lib/dates";
import {
  dashboardBalance,
  dashboardMonth,
  trendWindow,
} from "@/lib/ledger/dashboard";
import { monthMovements } from "@/lib/ledger/scope";
import { spendingChange } from "@/lib/ledger/spendingChange";
import { movementSpend } from "@/lib/ledger/valuation";

import type { RecurringPayment } from "@/types/db";
import type { Movement } from "@/types/ledger";

export function useDashboardView({
  yearMonth,
  movements: lifetimeMovements,
  reminders,
  debts,
  fund: snapshot,
}: {
  debts?: DashboardDebt[] | null;
  fund?: DashboardFund | null;
  yearMonth: string;
  movements: Movement[];
  reminders: RecurringPayment[];
}) {
  const settings = useSettings();
  const ratesByDate = useRatesByDate();
  const [visibleYearMonth, setVisibleYearMonth] = useState(yearMonth);

  const oldestYearMonth = useMemo(
    () =>
      lifetimeMovements.reduce<string | null>((oldest, row) => {
        const month = effectiveYearMonth(row);
        return oldest === null || month < oldest ? month : oldest;
      }, null),
    [lifetimeMovements],
  );
  const newestYearMonth = useMemo(
    () => newestYearMonthFrom(lifetimeMovements),
    [lifetimeMovements],
  );
  const forwardCap = forwardMonthCap(yearMonth, newestYearMonth);
  const hasOlder =
    oldestYearMonth !== null &&
    shiftYearMonth(visibleYearMonth, -1) >= oldestYearMonth;
  const hasNewer = visibleYearMonth < forwardCap;

  function shiftMonth(delta: number) {
    setVisibleYearMonth((current) => {
      const next = shiftYearMonth(current, delta);
      if (delta < 0 && oldestYearMonth !== null && next < oldestYearMonth) {
        return current;
      }
      if (delta > 0 && next > forwardCap) return current;
      return next;
    });
  }

  const monthTransactions = useMemo(
    () => monthMovements(lifetimeMovements, ALL_SOURCES, visibleYearMonth),
    [lifetimeMovements, visibleYearMonth],
  );

  const { start, end, previous, next } = trendWindow(
    yearMonth,
    visibleYearMonth,
    oldestYearMonth,
    forwardCap,
  );

  const trend = useMemo(() => {
    const months: {
      month: string;
      expense: number | null;
      hasData: boolean;
    }[] = [];
    for (let month = start; month <= end; month = shiftYearMonth(month, 1)) {
      const hasData =
        oldestYearMonth !== null &&
        month >= oldestYearMonth &&
        month <= forwardCap;
      let expense: number | null = 0;
      for (const tx of lifetimeMovements) {
        if (effectiveYearMonth(tx) !== month) continue;
        const value = movementSpend(tx, settings.base_currency, ratesByDate);
        if (value === null) {
          expense = null;
          break;
        }
        expense += value;
      }
      months.push({
        month,
        expense,
        hasData,
      });
    }
    return months;
  }, [
    start,
    end,
    forwardCap,
    oldestYearMonth,
    lifetimeMovements,
    settings.base_currency,
    ratesByDate,
  ]);

  const hasAnyData = oldestYearMonth !== null;

  const trendMax = useMemo(
    () => Math.max(...trend.map((month) => month.expense ?? 0), 0),
    [trend],
  );

  const today = useToday();
  const held = useHeldSources();
  const base = settings.base_currency;
  const router = useRouter();
  const staleFund =
    snapshot != null && (snapshot.asOf !== today || snapshot.currency !== base);
  const fund = staleFund ? null : snapshot;
  useEffect(() => {
    if (staleFund) router.refresh();
  }, [staleFund, router]);
  const balance = useMemo(
    () =>
      dashboardBalance(
        lifetimeMovements,
        reminders,
        base,
        ratesByDate,
        today,
        held,
        debts,
        fund,
      ),
    [lifetimeMovements, reminders, base, ratesByDate, today, held, debts, fund],
  );
  const month = useMemo(
    () => dashboardMonth(monthTransactions, base, ratesByDate),
    [monthTransactions, base, ratesByDate],
  );
  const comparison = useMemo(
    () =>
      month.totals && month.totals.expense > 0
        ? spendingChange(
            lifetimeMovements,
            monthTransactions,
            visibleYearMonth,
            today,
            base,
            ratesByDate,
          )
        : null,
    [
      month.totals,
      lifetimeMovements,
      monthTransactions,
      visibleYearMonth,
      today,
      base,
      ratesByDate,
    ],
  );

  return {
    visibleYearMonth,
    setVisibleYearMonth,
    balance,
    fund,
    today,
    comparison,
    month,
    hasOlder,
    hasNewer,
    shiftMonth,
    monthTransactions,
    trend,
    previous,
    next,
    trendMax,
    hasAnyData,
    currency: base,
  };
}
