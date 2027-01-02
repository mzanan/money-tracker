"use client";

import { entryToast } from "@/lib/transactionDisplay";
import { useId, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { resolveSourceLabel } from "@/lib/constants/sources";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useEntrySuggestionCatalog } from "@/hooks/useEntrySuggestionCatalog";
import { useNumberFormat } from "@/hooks/useNumberFormat";
import { useRates } from "@/hooks/useRates";
import { useManualSubmission } from "@/hooks/useManualSubmission";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings, useTimezone } from "@/hooks/useSettings";

import { createTransaction } from "@/lib/actions/transactions";

import {
  formatConverted,
  parseAmountInput,
  parseAndRoundAmount,
} from "@/lib/currency";
import { CURRENCY_CODES } from "@/lib/constants/currencies";
import {
  accountCurrencyOptions,
  currencyOptions,
} from "@/lib/accountCurrencies";
import { todayInTz } from "@/lib/dates";
import { useEntrySuggestions } from "./useEntrySuggestions";
import { useOccurredTime } from "./useOccurredTime";
import { useUiStore } from "@/stores/uiStore";

import { buildRepeatInput } from "@/lib/reminders";
import { parseTagsInput, tagsToInput } from "@/lib/tags";

import type { RecurringFrequency } from "@/types/db";

import type { Kind } from "./kindToggle";

interface QuickAddFormOptions {
  source: string;
  onAdded?: (source?: string) => void;
  entryType: Kind;
  setEntryType: (value: Kind) => void;
}

export function useQuickAddForm({
  source,
  onAdded,
  entryType,
  setEntryType,
}: QuickAddFormOptions) {
  const settings = useSettings();
  const { display } = useNumberFormat();
  const timezone = useTimezone();
  const ratesQuery = useRates();
  const { run, pending } = useServerAction();
  const prepareSubmission = useManualSubmission();
  const tagsId = useId();
  const formId = useId();

  const lastCurrency = useUiStore((state) => state.lastCurrency);
  const setLastCurrency = useUiStore((state) => state.setLastCurrency);

  const accountCurrencies = useAccountCurrencies();
  const declared = accountCurrencies[source];
  const choices = accountCurrencyOptions(
    declared,
    currencyOptions(settings.currencies, CURRENCY_CODES),
  );
  const initialCurrency =
    lastCurrency && choices.includes(lastCurrency) ? lastCurrency : choices[0];

  const [amount, setAmount] = useState("");
  const [currencyState, selectCurrency] = useState(initialCurrency);
  const [description, setDescription] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [fee, setFee] = useState("");
  const [date, setDate] = useState(() => todayInTz(timezone));
  const occurredTime = useOccurredTime();
  const [repeat, setRepeat] = useState(false);
  const [repeatFrequency, setRepeatFrequency] =
    useState<RecurringFrequency>("MONTHLY");
  const [repeatInterval, setRepeatInterval] = useState("6");
  const accountLabels = useAccountLabels();

  const currency = choices.includes(currencyState)
    ? currencyState
    : initialCurrency;
  const numericAmount = parseAmountInput(amount);

  const kind = entryType;
  const sourceLabel = resolveSourceLabel(source, accountLabels);
  const repeatAvailable = entryType === "expense";
  const repeatActive = repeat && repeatAvailable;

  function setCurrency(next: string) {
    if (next !== currencyState) setFee("");
    selectCurrency(next);
  }

  if (currency !== currencyState) {
    setCurrency(currency);
    setAmount("");
    setFee("");
  }

  const entrySuggestions = useEntrySuggestionCatalog();
  const {
    suggestions,
    applySuggestion,
    inputHandlers: descriptionHandlers,
  } = useEntrySuggestions({
    entrySuggestions,
    description,
    disabled: false,
    amount,
    tags: parseTagsInput(tagsInput),
    currencies: choices,
    fill: {
      setDescription,
      setKind: setEntryType,
      setTags: (tags) => setTagsInput(tagsToInput(tags)),
      setCurrency,
      setAmount,
    },
  });

  const preview = useMemo(
    () =>
      numericAmount === null
        ? null
        : formatConverted(
            numericAmount,
            currency,
            settings.base_currency,
            ratesQuery.data?.rates,
          ),
    [numericAmount, currency, settings.base_currency, ratesQuery.data],
  );

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const parsed = parseAndRoundAmount(amount, currency);
    if (!parsed.ok) {
      toast.error(parsed.error);
      return;
    }
    const rounded = parsed.amount;

    const feeParsed = fee.trim() ? parseAndRoundAmount(fee, currency) : null;
    if (feeParsed && !feeParsed.ok) {
      toast.error(`Fee: ${feeParsed.error}`);
      return;
    }
    const roundedFee = feeParsed?.amount;
    const tags = parseTagsInput(tagsInput);
    const repeatInput = repeatActive
      ? buildRepeatInput({
          description,
          tags,
          accountLabel: sourceLabel,
          frequency: repeatFrequency,
          intervalMonths: repeatInterval,
        })
      : undefined;

    run(
      prepareSubmission((submissionId) =>
        createTransaction({
          submissionId,
          kind,
          amount: rounded,
          currency,
          tags,
          note: description.trim() || null,
          occurredOn: date,
          occurredAt: occurredTime.occurredAtFor(date),
          source,
          fee: roundedFee,
          repeat: repeatInput,
        }),
      ),
      {
        success: display(
          entryToast({
            kind,
            amount: rounded,
            fee: roundedFee,
            currency,
            repeat: repeatInput,
          }),
        ),
        onSuccess: () => {
          setAmount("");
          setDescription("");
          setTagsInput("");
          setFee("");
          setRepeat(false);
          setLastCurrency(currency);
          occurredTime.reset();
          onAdded?.(kind === "expense" ? source : undefined);
        },
      },
    );
  }

  const submitDisabled = pending || numericAmount === null;
  const showPreview =
    Boolean(preview) ||
    (currency !== settings.base_currency &&
      ratesQuery.isPending &&
      numericAmount !== null);

  return {
    amount,
    setAmount,
    currency,
    setCurrency,
    currencies: choices,
    numericAmount,
    preview: preview && display(preview),
    ratesPending: ratesQuery.isPending,
    ratesStale: ratesQuery.data?.stale ?? false,
    baseCurrency: settings.base_currency,
    description,
    setDescription,
    suggestions,
    applySuggestion,
    descriptionHandlers,
    tagsId,
    formId,
    tagsInput,
    setTagsInput,
    fee,
    setFee,
    sourceLabel,
    submitDisabled,
    showPreview,
    repeat,
    setRepeat,
    repeatAvailable,
    repeatActive,
    repeatFrequency,
    setRepeatFrequency,
    repeatInterval,
    setRepeatInterval,
    date,
    setDate,
    time: occurredTime.time,
    setTime: occurredTime.setTime,
    pending,
    handleSubmit,
  };
}
