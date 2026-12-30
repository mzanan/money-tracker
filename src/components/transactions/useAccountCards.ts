"use client";

import { useState } from "react";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useHeldSources } from "@/hooks/useHeldAccounts";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useMonthly } from "@/hooks/useMonthly";
import { useSettings } from "@/hooks/useSettings";
import { ALL_SOURCES, MANUAL_SOURCE } from "@/lib/constants/sources";
import { formatMoney } from "@/lib/currency";
import { accountCardBalances, unratedNote } from "@/lib/ledger/accountCards";
import { periodTotals } from "@/lib/ledger/scope";
import { canTakeOpening } from "@/lib/openingBalance";
import { useSourceFilter } from "./useSourceFilter";

export function useAccountCards(props: {
  sources: string[];
  selected: string;
  onChange: (source: string) => void;
}) {
  const { ledger } = useMonthly();
  const { base_currency: base } = useSettings();
  const heldSources = useHeldSources();
  const accountCurrencies = useAccountCurrencies();
  const { mask } = useHideAmounts();
  const { tabSources, labelOf } = useSourceFilter(props);
  const [opening, setOpening] = useState<string | null>(null);
  const [total, ...rows] = accountCardBalances({
    sources: tabSources,
    movements: ledger,
    accountCurrencies,
    baseCurrency: base,
    ratesByDate: ledger.ratesByDate,
    asOf: ledger.today,
    heldSources,
  });
  const cards = rows
    .sort(
      (a, b) =>
        Number(a.source === MANUAL_SOURCE) - Number(b.source === MANUAL_SOURCE),
    )
    .map((row) => {
      const openings = ledger.openings[row.source];
      const activity = ledger.balances.filter(
        (b) => b.kind === "asset" && b.key === row.source && b.hasFlow,
      );
      const needsBalance =
        canTakeOpening(row.source) &&
        !ledger.csvSources.includes(row.source) &&
        (!openings || activity.some((b) => !openings[b.currency]));
      return {
        source: row.source,
        label: labelOf(row.source),
        amount: row.incomplete
          ? "—"
          : mask(formatMoney(row.total, row.currency)),
        balanceLabel: !needsBalance
          ? "Balance"
          : openings
            ? "Partial balance"
            : "Net activity",
        note:
          unratedNote(row.unrated) ??
          (row.totalInBase === null
            ? null
            : mask(formatMoney(row.totalInBase, base))),
        canSet: canTakeOpening(row.source),
        hasActivity: activity.length > 0,
        needsBalance,
      };
    });
  const cashOnly = cards.length === 1 && cards[0].source === MANUAL_SOURCE;
  const incomplete = cards.some((card) => card.needsBalance);
  const fresh = incomplete && !ledger.oldest;
  const showSpend = incomplete && ledger.yearMonth === ledger.today.slice(0, 7);
  const spent = showSpend
    ? periodTotals(
        ledger.movements.filter((m) => m.occurredOn === ledger.today),
        ALL_SOURCES,
        base,
        ledger.ratesByDate,
      )
    : null;
  const missing = unratedNote(
    spent ? (spent.unratedExpenses ?? []) : total.unrated,
  );
  return {
    cards,
    cashOnly,
    fresh,
    opening,
    setOpening,
    labelOf,
    accountCurrencies,
    openings: ledger.openings,
    title: showSpend
      ? "Spent today"
      : incomplete
        ? "Recorded balance"
        : "Total balance",
    amount: (spent ? !!missing : total.incomplete)
      ? "—"
      : mask(
          formatMoney(
            spent?.expense ?? total.total,
            showSpend ? base : total.currency,
          ),
        ),
    note:
      missing ??
      (incomplete && !showSpend ? "Some starting balances are missing." : null),
  };
}
