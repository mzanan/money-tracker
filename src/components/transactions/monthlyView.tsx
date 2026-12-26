"use client";

import { Activity } from "react";
import { ErrorFallback } from "@/components/layout/errorFallback";
import { AccountMetadataProvider } from "@/components/providers/accountMetadataProvider";
import { LedgerMovementsProvider } from "@/hooks/useLedgerMovements";
import { MonthlyProvider, useMonthlyView } from "@/hooks/useMonthly";
import { RatesByDateProvider } from "@/hooks/useRatesByDate";
import type { Location, RecurringPayment } from "@/types/db";

import { DashboardSkeleton } from "./dashboardSkeleton";
import { MonthDashboard } from "./monthDashboard";

export function MonthlyView({
  session,
  initial,
  home,
  ...props
}: {
  session: string;
  initial: string;
  home: boolean;
  places: Location[];
  reminders: RecurringPayment[];
  completedReminders: RecurringPayment[];
}) {
  const { ledger, select, changingMonth, error, refetch } = useMonthlyView(
    session,
    initial,
    home,
  );
  const fallback = error && (
    <ErrorFallback error={error} retry={() => void refetch()} />
  );
  if (!ledger) return fallback ?? <DashboardSkeleton />;
  return (
    <>
      {fallback}
      <Activity mode={error ? "hidden" : "visible"}>
        <MonthlyProvider value={{ ledger, select, home, changingMonth }}>
          <AccountMetadataProvider value={ledger.accountMetadata}>
            <RatesByDateProvider value={ledger.ratesByDate}>
              <LedgerMovementsProvider value={ledger.movements}>
                <MonthDashboard
                  {...props}
                  yearMonth={ledger.yearMonth}
                  today={ledger.today}
                  movements={ledger.movements}
                  sources={ledger.sources}
                  csvSources={ledger.csvSources}
                  withdrawalSources={ledger.withdrawalSources}
                  recentTags={home ? ledger.recentTags : null}
                />
              </LedgerMovementsProvider>
            </RatesByDateProvider>
          </AccountMetadataProvider>
        </MonthlyProvider>
      </Activity>
    </>
  );
}
