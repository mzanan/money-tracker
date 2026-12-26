"use client";
import { useHistoryPage } from "@/hooks/useHistoryPage";
import { LedgerMovementsProvider } from "@/hooks/useLedgerMovements";
import { RatesByDateProvider } from "@/hooks/useRatesByDate";
import type { HistoryFilter } from "@/lib/data/historyPage";
import { MonthView } from "./monthView";

export function HistoryResults({ filter }: { filter: HistoryFilter }) {
  const { sentinel, movements, ratesByDate, matches, loading } = useHistoryPage(
    filter,
    true,
  );
  return (
    <RatesByDateProvider value={ratesByDate}>
      <LedgerMovementsProvider value={movements}>
        <MonthView
          movements={matches}
          scope={filter.source}
          groupCarriedOver={false}
          emptyLabel={
            loading ? "Loading more" : "No transactions match these filters."
          }
        />
        <div ref={sentinel} className="h-px" />
      </LedgerMovementsProvider>
    </RatesByDateProvider>
  );
}
