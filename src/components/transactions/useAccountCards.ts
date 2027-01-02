"use client";

import { useMemo, useRef, useState } from "react";

import { useCashActionDrawer } from "@/components/cash/useCashActionDrawer";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useHeldSources } from "@/hooks/useHeldAccounts";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useRatesByDate } from "@/hooks/useRatesByDate";
import { useSettings, useToday } from "@/hooks/useSettings";
import {
  ACCOUNT_CAROUSEL_QUERY,
  ALL_ACCOUNTS_CARD_TONE,
  accountCardTone,
} from "@/lib/constants/accountCards";
import { ALL_SOURCES } from "@/lib/constants/sources";
import { formatAmount, formatSignedOrNull } from "@/lib/currency";
import { accountCardBalances, unratedNote } from "@/lib/ledger/accountCards";

import { useMonthly } from "@/hooks/useMonthly";
import { useCarouselSelect } from "./useCarouselSelect";
import { useSourceFilter } from "./useSourceFilter";
import { useTabStripScroll } from "./useTabStripScroll";

export function useAccountCards({
  sources,
  selected,
  onChange,
  withdrawalSources,
}: {
  sources: string[];

  selected: string;
  onChange: (source: string) => void;
  withdrawalSources: string[];
}) {
  const [opening, setOpening] = useState<string | null>(null);
  const { ledger } = useMonthly();
  const settings = useSettings();
  const ratesByDate = useRatesByDate();
  const heldSources = useHeldSources();
  const accountCurrencies = useAccountCurrencies();
  const { mask } = useHideAmounts();
  const { tabSources, labelOf } = useSourceFilter({
    sources,
    selected,
    onChange,
  });
  const carousel = useMediaQuery(ACCOUNT_CAROUSEL_QUERY);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const scroll = useTabStripScroll({
    scrollerRef,
    contentRef,
    selected,
    tabs: tabSources,
    carousel,
  });
  useCarouselSelect({
    scrollerRef,
    contentRef,
    enabled: carousel,
    selected,
    onSelect: onChange,
  });
  const cash = useCashActionDrawer();
  const base = settings.base_currency;
  const today = useToday();

  const balances = useMemo(
    () =>
      accountCardBalances({
        sources: tabSources,
        movements: ledger,
        accountCurrencies,
        baseCurrency: base,
        ratesByDate,
        asOf: today,
        heldSources,
      }),
    [
      tabSources,
      ledger,
      accountCurrencies,
      base,
      ratesByDate,
      today,
      heldSources,
    ],
  );

  const cards = balances.map((balance, index) => {
    const isAll = balance.source === ALL_SOURCES;
    const inBase =
      balance.totalInBase === null
        ? null
        : formatSignedOrNull(balance.totalInBase, base);
    return {
      source: balance.source,
      label: isAll ? "Total balance" : labelOf(balance.source),
      tone: isAll ? ALL_ACCOUNTS_CARD_TONE : accountCardTone(index - 1),
      featured: isAll,
      amountsToggle: isAll,
      selected: balance.source === selected,
      amount: mask(
        formatAmount(balance.total, balance.currency, { signed: true }),
      ),
      currency: balance.currency,
      inBase: inBase === null ? null : mask(inBase),
      note: unratedNote(balance.unrated),
    };
  });

  return {
    cards,
    opening,
    setOpening,
    labelOf,
    accountCurrencies,
    openings: ledger.openings,
    scrollerRef,
    contentRef,
    scroll,
    carousel,
    cash,
    cashActions: {
      onWithdraw: withdrawalSources.length > 0 ? cash.openWithdraw : undefined,
      onExchange: cash.openExchange,
    },
  };
}
