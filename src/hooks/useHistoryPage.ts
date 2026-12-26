"use client";
import { useCallback, useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useSettings } from "@/hooks/useSettings";
import { useLedgerSession } from "@/components/providers/ledgerSession";
import type { HistoryFilter, HistoryPage } from "@/lib/data/historyPage";
import { ledgerKey, readLedger } from "@/lib/monthlyClient";
import type { Movement, RatesByDate } from "@/types/ledger";

export function useHistoryPage(filter: HistoryFilter, enabled: boolean) {
  const session = useLedgerSession();
  const currency = useSettings().base_currency;

  const { data, hasNextPage, isFetching, fetchNextPage, error } =
    useInfiniteQuery({
      queryKey: [...ledgerKey, session, "history", currency, filter],
      initialPageParam: null as string | null,
      queryFn: ({ signal, pageParam }) =>
        readLedger<HistoryPage>(
          session,
          { kind: "history", currency, ...filter, before: pageParam },
          signal,
        ),
      getNextPageParam: (page) => page.next,
      enabled,
      gcTime: 60000,
    });
  const sentinel = useCallback(
    (target: HTMLDivElement | null) => {
      if (!enabled || !target || !hasNextPage || isFetching || error) return;
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) void fetchNextPage();
        },
        { rootMargin: "200px" },
      );
      observer.observe(target);
      return () => observer.disconnect();
    },
    [enabled, hasNextPage, isFetching, fetchNextPage, error],
  );
  const result = useMemo(() => {
    const rows = new Map<string, Movement>();
    const ids = new Set<string>();
    const ratesByDate: RatesByDate = {};
    for (const page of data?.pages ?? []) {
      for (const m of page.movements) rows.set(m.id, m);
      for (const id of page.matches) ids.add(id);
      Object.assign(ratesByDate, page.ratesByDate);
    }
    return {
      movements: [...rows.values()],
      matches: [...ids].map((id) => rows.get(id)!),
      ratesByDate,
    };
  }, [data]);
  if (enabled && error) throw error;
  return { ...result, sentinel, loading: isFetching || hasNextPage };
}
