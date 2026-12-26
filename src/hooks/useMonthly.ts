"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { useLedgerSession } from "@/components/providers/ledgerSession";
import { createStrictContext } from "@/hooks/createStrictContext";
import type { MonthlyLedger } from "@/lib/data/monthlyLedger";
import { forwardMonthCap } from "@/lib/dates";
import { monthKey, readLedger } from "@/lib/monthlyClient";

const [MonthlyProvider, useMonthly] = createStrictContext<{
  ledger: MonthlyLedger;
  home: boolean;
  pendingMonth: string | null;
  select: React.Dispatch<React.SetStateAction<string>>;
}>("useMonthly");
export { MonthlyProvider, useMonthly };

function useMonthQuery(
  month: string,
  home: boolean,
  enabled: boolean,
  keepPrevious = false,
) {
  const session = useLedgerSession();
  return useQuery({
    queryKey: monthKey(session, month, home),
    queryFn: ({ signal }) =>
      readLedger<MonthlyLedger>(
        session,
        { kind: "month", month, home },
        signal,
      ),
    enabled,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  });
}

export function useMonthlyView(
  session: string,
  initial: string,
  home: boolean,
) {
  const active = useLedgerSession();
  const [month, select] = useState(initial);
  const valid = active === session;
  const { data, error, refetch, isPlaceholderData } = useMonthQuery(
    month,
    home,
    valid,
    true,
  );
  useEffect(() => {
    if (!valid) window.location.reload();
  }, [valid]);
  const cap = data && forwardMonthCap(data.today.slice(0, 7), data.newest);
  const beyondCap = data && cap && data.yearMonth > cap;
  if (beyondCap && month === data.yearMonth) select(cap);
  return {
    ledger: valid && !beyondCap ? data : undefined,
    select,
    pendingMonth: isPlaceholderData ? month : null,
    error,
    refetch,
  };
}

export function useCalendarMonth(month: string, open: boolean) {
  const { ledger, home } = useMonthly();
  const current = month === ledger.yearMonth;
  const { data, error } = useMonthQuery(month, home, open && !current);
  if (!current && open && error) throw error;
  return current ? ledger : data;
}
