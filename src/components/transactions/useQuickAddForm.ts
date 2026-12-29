"use client";

import {
  entryToast,
  transferToast,
  withdrawalToast,
} from "@/lib/transactionDisplay";
import { useId, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  resolveSourceLabel,
  transferAvailableFor,
  withdrawalAvailableFor,
} from "@/lib/constants/sources";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useEntrySuggestionCatalog } from "@/hooks/useEntrySuggestionCatalog";
import { useNumberFormat } from "@/hooks/useNumberFormat";
import { useRates } from "@/hooks/useRates";
import { useManualSubmission } from "@/hooks/useManualSubmission";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings, useTimezone } from "@/hooks/useSettings";
import { recordWithdrawalExpense } from "@/lib/actions/cash";
import { createTransaction } from "@/lib/actions/transactions";
import { recordTransfer } from "@/lib/actions/transfers";
import {
  formatConverted,
  parseAmountInput,
  parseAndRoundAmount,
} from "@/lib/currency";
import {
  acceptedCurrencies,
  preferredAccountCurrency,
} from "@/lib/accountCurrencies";
import { todayInTz } from "@/lib/dates";
import { withdrawalChargedAmount } from "@/lib/withdrawal";
import { parseFeeDrafts } from "@/lib/transfer";

import { useEntrySuggestions } from "./useEntrySuggestions";
import { useOccurredTime } from "./useOccurredTime";
import { useTransferDraft } from "./useTransferDraft";
import { useWithdrawalDraft } from "./useWithdrawalDraft";
import { useUiStore } from "@/stores/uiStore";

import { availableEntryTypes, type EntryType } from "@/lib/entryTypes";
import { buildRepeatInput } from "@/lib/reminders";
import { parseTagsInput, tagsToInput } from "@/lib/tags";

import type { RecurringFrequency } from "@/types/db";

import type { Kind } from "./kindToggle";

interface QuickAddFormOptions {
  source: string;
  onAdded?: () => void;
  initialEntryType?: EntryType;
}

export function useQuickAddForm({
  source,
  onAdded,
  initialEntryType = "expense",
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
  const fallbackCurrency =
    lastCurrency && settings.currencies.includes(lastCurrency)
      ? lastCurrency
      : settings.currencies[0];
  const initialCurrency =
    preferredAccountCurrency(
      accountCurrencies[source],
      settings.currencies,
      fallbackCurrency,
    ) ?? fallbackCurrency;

  const [entryType, setEntryTypeState] = useState<EntryType>(() =>
    availableEntryTypes(
      transferAvailableFor(source),
      withdrawalAvailableFor(source),
    ).includes(initialEntryType)
      ? initialEntryType
      : "expense",
  );
  const [amount, setAmount] = useState("");
  const [currencyState, setCurrency] = useState(initialCurrency);
  const [description, setDescription] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [fee, setFee] = useState("");
  const [date, setDate] = useState(() => todayInTz(timezone));
  const occurredTime = useOccurredTime();
  const [lastSource, setLastSource] = useState(source);
  const [repeat, setRepeat] = useState(false);
  const [repeatFrequency, setRepeatFrequency] =
    useState<RecurringFrequency>("MONTHLY");
  const [repeatInterval, setRepeatInterval] = useState("6");
  const accountLabels = useAccountLabels();

  const currency = settings.currencies.includes(currencyState)
    ? currencyState
    : settings.currencies[0];

  const numericAmount = parseAmountInput(amount);

  const kind: Kind = entryType === "income" ? "income" : "expense";
  const entryTypes = availableEntryTypes(
    transferAvailableFor(source),
    withdrawalAvailableFor(source),
  );
  const transferActive =
    entryType === "transfer" && entryTypes.includes("transfer");
  const withdrawalActive =
    entryType === "withdrawal" && entryTypes.includes("withdrawal");
  const sourceLabel = resolveSourceLabel(source, accountLabels);
  const repeatAvailable = entryType === "expense";
  const repeatActive = repeat && repeatAvailable;

  const transferDraft = useTransferDraft({
    txSource: source,
    txCurrency: currency,
    txAmount: numericAmount ?? 0,
    sentOn: date,
    active: transferActive,
  });
  const withdrawalDraft = useWithdrawalDraft({
    currencies: settings.currencies,
    preferred: preferredAccountCurrency(
      accountCurrencies[source],
      settings.currencies,
      currency,
    ),
  });

  function resetModes() {
    withdrawalDraft.reset();
    transferDraft.reset();
    setEntryTypeState((current) =>
      current === "transfer" || current === "withdrawal" ? "expense" : current,
    );
  }

  function setEntryType(next: EntryType) {
    if (next !== "transfer") transferDraft.reset();
    if (next !== "withdrawal") withdrawalDraft.reset();
    setEntryTypeState(next);
  }

  function setKind(next: Kind) {
    setEntryTypeState(next);
  }

  if (source !== lastSource) {
    setLastSource(source);
    withdrawalDraft.reset();
    transferDraft.reset();
    if (!entryTypes.includes(entryType)) setEntryTypeState("expense");
    const sourceCurrency = preferredAccountCurrency(
      accountCurrencies[source],
      settings.currencies,
      currency,
    );
    if (sourceCurrency) setCurrency(sourceCurrency);
  }

  const entrySuggestions = useEntrySuggestionCatalog();
  const {
    suggestions,
    applySuggestion,
    inputHandlers: descriptionHandlers,
  } = useEntrySuggestions({
    entrySuggestions,
    description,
    disabled: transferActive || withdrawalActive,
    amount,
    tags: parseTagsInput(tagsInput),
    currencies: acceptedCurrencies(
      accountCurrencies[source],
      settings.currencies,
    ),
    fill: {
      setDescription,
      setKind,
      setTags: (tags) => setTagsInput(tagsToInput(tags)),
      setCurrency,
      setAmount,
      resetModes,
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
    const parsed = parseAndRoundAmount(amount, currency);
    if (!parsed.ok) {
      toast.error(parsed.error);
      return;
    }
    const rounded = parsed.amount;

    if (transferActive) {
      if (!transferDraft.selected) {
        toast.error("Pick the destination account");
        return;
      }
      const transferFeeEntries = parseFeeDrafts(
        transferDraft.fees,
        parseAmountInput,
      );
      run(
        prepareSubmission((submissionId) =>
          recordTransfer({
            submissionId,
            amount: rounded,
            currency,
            source,
            destinationSource: transferDraft.selected,
            occurredOn: date,
            occurredAt: occurredTime.occurredAtFor(date),
            receivedOn: transferDraft.receivedOn,
            note: description.trim() || null,
            tags: parseTagsInput(tagsInput),
            fees: transferFeeEntries,
            ...(transferDraft.received
              ? { received: transferDraft.received }
              : {}),
          }),
        ),
        {
          success: display(
            transferToast(rounded, currency, transferDraft.notReceived),
          ),
          onSuccess: () => {
            setAmount("");
            setDescription("");
            setTagsInput("");
            setFee("");
            setEntryTypeState("expense");
            setRepeat(false);
            transferDraft.reset();
            setLastCurrency(currency);
            occurredTime.reset();
            onAdded?.();
          },
        },
      );
      return;
    }

    if (withdrawalActive) {
      const total = parseAmountInput(withdrawalDraft.total);
      if (total === null) {
        toast.error("Enter the total charged");
        return;
      }
      const fee = parseAmountInput(withdrawalDraft.fee) ?? undefined;
      const booked = withdrawalChargedAmount({
        received: rounded,
        receivedCurrency: currency,
        chargedCurrency: withdrawalDraft.chargedCurrency,
        total,
        fee,
      });
      if (booked === null) {
        toast.error("Charged amount must be greater than the fee");
        return;
      }
      run(
        prepareSubmission((submissionId) =>
          recordWithdrawalExpense({
            submissionId,
            cashAmount: rounded,
            cashCurrency: currency,
            chargedCurrency: withdrawalDraft.chargedCurrency,
            total,
            fee,
            source,
            occurredOn: date,
            occurredAt: occurredTime.occurredAtFor(date),
            note: description.trim() || null,
            tags: parseTagsInput(tagsInput),
          }),
        ),
        {
          success: display(
            withdrawalToast(booked, withdrawalDraft.chargedCurrency),
          ),
          onSuccess: () => {
            setAmount("");
            setDescription("");
            setTagsInput("");
            setFee("");
            withdrawalDraft.reset();
            setEntryTypeState("expense");
            setRepeat(false);
            setLastCurrency(currency);
            occurredTime.reset();
            onAdded?.();
          },
        },
      );
      return;
    }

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
          onAdded?.();
        },
      },
    );
  }

  const submitDisabled =
    pending ||
    numericAmount === null ||
    (withdrawalActive && !withdrawalDraft.totalFilled) ||
    (transferActive && !transferDraft.selected);
  const showPreview =
    !withdrawalActive &&
    !transferActive &&
    (Boolean(preview) ||
      (currency !== settings.base_currency &&
        ratesQuery.isPending &&
        numericAmount !== null));

  return {
    entryType,
    setEntryType,
    entryTypes,
    amount,
    setAmount,
    currency,
    setCurrency,
    currencies: settings.currencies,
    numericAmount,
    preview: preview && display(preview),
    ratesPending: ratesQuery.isPending,
    ratesStale: ratesQuery.data?.stale ?? false,
    baseCurrency: settings.base_currency,
    transferActive,
    transferSources: transferDraft.sources,
    transferDestination: transferDraft.selected,
    setTransferDestination: transferDraft.setSelected,
    transferFees: transferDraft.fees,
    setTransferFees: transferDraft.setFees,
    receivedAmount: transferDraft.receivedAmount,
    transferNotReceived: transferDraft.notReceived,
    setTransferNotReceived: transferDraft.setNotReceived,
    transferCreditedOn: transferDraft.creditedOn,
    setTransferCreditedOn: transferDraft.setCreditedOn,
    setReceivedAmount: transferDraft.setReceivedAmount,
    receivedCurrency: transferDraft.receivedCurrency,
    transferReceivedRequired: transferDraft.receivedRequired,
    setReceivedCurrency: transferDraft.setReceivedCurrency,
    destinationCurrency: transferDraft.destinationCurrency,
    transferPreview: transferDraft.preview,
    withdrawalActive,
    withdrawalTotal: withdrawalDraft.total,
    setWithdrawalTotal: withdrawalDraft.setTotal,
    withdrawalFee: withdrawalDraft.fee,
    setWithdrawalFee: withdrawalDraft.setFee,
    withdrawalTotalFilled: withdrawalDraft.totalFilled,
    chargedCurrency: withdrawalDraft.chargedCurrency,
    setChargedCurrency: withdrawalDraft.setChargedCurrency,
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
    feeAvailable: !transferActive && !withdrawalActive,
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
