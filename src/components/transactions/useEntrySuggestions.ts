"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import {
  matchEntrySuggestions,
  suggestionAmountFill,
  suggestionKey,
  type EntrySuggestion,
} from "@/lib/entrySuggestions";
import { useQuery } from "@tanstack/react-query";
import { useLedgerSession } from "@/components/providers/ledgerSession";
import { ledgerKey, readLedger } from "@/lib/monthlyClient";
import { sameTags } from "@/lib/tags";

import type { Kind } from "./kindToggle";

interface EntrySuggestionFill {
  setDescription: (value: string) => void;
  setKind?: (value: Kind) => void;
  setTags: (value: string[]) => void;
  setCurrency: (value: string) => void;
  setAmount: (value: string) => void;
  resetModes?: () => void;
}

export function useEntrySuggestions({
  entrySuggestions,
  description,
  disabled,
  amount,
  tags,
  currencies,
  fill,
}: {
  entrySuggestions: EntrySuggestion[];
  description: string;
  disabled: boolean;
  amount: string;
  tags: string[];
  currencies: string[];
  fill: EntrySuggestionFill;
}) {
  const [appliedKey, setAppliedKey] = useState<string | null>(() =>
    description ? suggestionKey(description) : null,
  );
  const descriptionField = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [filledAmount, setFilledAmount] = useState<string | null>(null);
  const [filledTags, setFilledTags] = useState<string[] | null>(null);

  if (appliedKey !== null && suggestionKey(description) !== appliedKey) {
    setAppliedKey(null);
  }

  const session = useLedgerSession();
  const hidden = disabled || !open || appliedKey !== null;
  const input = suggestionKey(description);
  const [term, setTerm] = useState("");
  useEffect(() => {
    if (hidden || !input) return;
    const timer = setTimeout(() => setTerm(input), 180);
    return () => clearTimeout(timer);
  }, [input, hidden]);
  const remote = useQuery({
    queryKey: [...ledgerKey, session, "suggest", term],
    enabled:
      !!session &&
      !hidden &&
      !!term &&
      term === input &&
      entrySuggestions.length === 0,
    queryFn: ({ signal }) =>
      readLedger<EntrySuggestion[]>(
        session,
        { kind: "suggest", input: term },
        signal,
      ),
    gcTime: 30000,
  });
  const matches = useMemo(
    () =>
      entrySuggestions.length
        ? matchEntrySuggestions(entrySuggestions, description)
        : term === input
          ? (remote.data ?? [])
          : [],
    [entrySuggestions, description, term, input, remote.data],
  );

  function applySuggestion(suggestion: EntrySuggestion) {
    fill.setDescription(suggestion.note);
    fill.setKind?.(suggestion.kind);
    if (tags.length === 0 || sameTags(tags, filledTags)) {
      fill.setTags(suggestion.tags);
      setFilledTags(suggestion.tags);
    }
    fill.resetModes?.();
    setAppliedKey(suggestion.key);
    const amountField = descriptionField.current
      ?.closest('form, [role="dialog"]')
      ?.querySelector<HTMLInputElement>("input[data-entry-amount]");
    const amountFill = suggestionAmountFill(suggestion, {
      amount: amountField?.validity.customError ? null : amount,
      filledAmount,
      currencies,
    });
    if (amountFill) {
      if (amountFill.currency) fill.setCurrency(amountFill.currency);
      fill.setAmount(amountFill.amount);
      setFilledAmount(amountFill.amount || null);
    }
  }

  const listVisible = !hidden && matches.length > 0;
  const listVisibleRef = useRef(listVisible);

  useLayoutEffect(() => {
    listVisibleRef.current = listVisible;
  }, [listVisible]);

  useEffect(() => {
    if (!listVisible || !("CloseWatcher" in window)) return;
    const watcher = new CloseWatcher();
    watcher.onclose = () => setOpen(false);
    return () => watcher.destroy();
  }, [listVisible]);

  const ref = useCallback((node: HTMLElement | null) => {
    descriptionField.current = node;
    if (!node) return;
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      if (listVisibleRef.current) event.stopPropagation();
      setOpen(false);
    };
    node.addEventListener("keydown", closeOnEscape);
    return () => node.removeEventListener("keydown", closeOnEscape);
  }, []);

  const inputHandlers = {
    ref,
    onFocus: () => setOpen(true),
    onBlur: () => setOpen(false),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key !== "Escape") setOpen(true);
    },
  };

  return { suggestions: hidden ? [] : matches, applySuggestion, inputHandlers };
}
