"use client";

import { entryToast } from "@/lib/transactionDisplay";
import { useId, useMemo, useState, type SyntheticEvent } from "react";
import { toast } from "sonner";

import { resolveSourceLabel } from "@/lib/constants/sources";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useEntrySuggestionCatalog } from "@/hooks/useEntrySuggestionCatalog";
import { useNumberFormat } from "@/hooks/useNumberFormat";
import { useRates } from "@/hooks/useRates";
import {
  newSubmissionId,
  useManualSubmission,
} from "@/hooks/useManualSubmission";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings, useTimezone } from "@/hooks/useSettings";

import { useAddEntryPanel, useSaveDraft } from "./useAddEntryPanel";
import {
  finishExpenseDraft,
  expenseRequest,
  readExpenseDraft,
  writeExpenseDraft,
  type ExpenseDraft,
} from "@/lib/expenseDraft";
import { createTransaction } from "@/lib/actions/transactions";

import {
  formatConverted,
  parseAmountInput,
  parseAndRoundAmount,
} from "@/lib/currency";
import { accountCurrencyOptions } from "@/lib/accountCurrencies";
import { todayInTz } from "@/lib/dates";
import { useEntrySuggestions } from "./useEntrySuggestions";
import { useOccurredTime } from "./useOccurredTime";
import { useUiStore } from "@/stores/uiStore";

import { buildRepeatInput } from "@/lib/reminders";
import { parseTagsInput, tagsToInput } from "@/lib/tags";

import type { RecurringFrequency } from "@/types/db";

import type { Kind } from "./kindToggle";

interface QuickAddFormOptions {
  initialSource: string;
  accountOptions: string[];
  reset: () => void;
  onAdded?: (source?: string) => void;
  entryType: Kind;
  switchSuggestion?: (next: Kind) => void;
}

export function useQuickAddForm({
  initialSource,
  accountOptions,
  reset,
  onAdded,
  entryType,
  switchSuggestion,
}: QuickAddFormOptions) {
  const { session, draft, source, onSourceChange } = useAddEntryPanel(
    initialSource,
    entryType === "expense",
  );
  const saved = draft?.fields;
  const [retry, setRetry] = useState(draft?.request);
  const settings = useSettings();
  const { display, money, formatEdit } = useNumberFormat();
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
  const choices = accountCurrencyOptions(declared, settings.currencies);
  const initialCurrency =
    lastCurrency && choices.includes(lastCurrency) ? lastCurrency : choices[0];

  const [amount, setAmount] = useState(saved?.amount ?? "");
  const [currencyState, selectCurrency] = useState(
    saved?.currency ?? initialCurrency,
  );
  const [description, setDescription] = useState(saved?.description ?? "");
  const [tagsInput, setTagsInput] = useState(saved?.tagsInput ?? "");
  const [fee, setFee] = useState(saved?.fee ?? "");
  const [date, setDate] = useState(() => saved?.date ?? todayInTz(timezone));
  const occurredTime = useOccurredTime(undefined, saved?.time);
  const [repeat, setRepeat] = useState(saved?.repeat ?? false);
  const [repeatFrequency, setRepeatFrequency] = useState<RecurringFrequency>(
    saved?.repeatFrequency ?? "MONTHLY",
  );
  const [repeatInterval, setRepeatInterval] = useState(
    saved?.repeatInterval ?? "6",
  );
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

  const unavailable =
    !accountOptions.includes(source) ||
    Boolean(
      saved &&
      source === saved.source &&
      currencyState === saved.currency &&
      !choices.includes(saved.currency),
    );
  const fields = {
    source,
    amount,
    currency: currencyState,
    description,
    tagsInput,
    fee,
    date,
    time: occurredTime.time,
    repeat,
    repeatFrequency,
    repeatInterval,
  };
  useSaveDraft(
    repeatAvailable ? session : "",
    fields,
    Boolean(retry) || unavailable || pending,
  );

  function discard() {
    if (kind === "expense") writeExpenseDraft(session);
    reset();
  }

  if (!unavailable && currency !== currencyState) {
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

  function send(request: NonNullable<ExpenseDraft["request"]>) {
    const validated = expenseRequest.safeParse(request);
    if (!validated.success) {
      toast.error(validated.error.issues[0].message);
      return;
    }
    if (!writeExpenseDraft(session, { savedAt: Date.now(), fields, request })) {
      toast.error("Can't save safely. Free up browser storage and try again.");
      return;
    }
    run(() => createTransaction(request), {
      success: display(entryToast(request)),
      onError: () => setRetry(request),
      onSuccess: () => {
        finishExpenseDraft(session, request.submissionId);
        setLastCurrency(request.currency);
        reset();
        onAdded?.(request.source);
      },
    });
  }

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    if (pending) return;
    if (retry) return send(retry);
    if (unavailable) return;
    if (!date) {
      toast.error("Choose a date.");
      return;
    }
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

    const details = {
      amount: rounded,
      currency,
      tags,
      note: description.trim() || null,
      occurredOn: date,
      occurredAt: occurredTime.occurredAtFor(date),
      source,
      fee: roundedFee,
      repeat: repeatInput,
    };
    if (kind === "expense")
      return send({ ...details, kind, submissionId: newSubmissionId() });
    run(
      prepareSubmission((submissionId) =>
        createTransaction({ ...details, kind, submissionId }),
      ),
      {
        success: display(entryToast({ ...details, kind })),
        onSuccess: () => {
          setLastCurrency(currency);
          reset();
          onAdded?.();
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
    source,
    onSourceChange,
    restored: Boolean(saved),
    discard,
    retry,
    unavailable,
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
    recoveryAmount: retry
      ? money(retry.amount, retry.currency, { precise: true })
      : [formatEdit(amount), currencyState].join(" "),
    suggestions,
    applySuggestion(item: Parameters<typeof applySuggestion>[0]) {
      if (item.kind !== kind) {
        if (
          !switchSuggestion ||
          saved ||
          (kind === "income" && readExpenseDraft(session))
        ) {
          toast.error("Open the other tab to keep both entries separate.");
          return;
        }
        if (kind === "expense") writeExpenseDraft(session);
        switchSuggestion(item.kind);
      }
      applySuggestion(item);
    },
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
