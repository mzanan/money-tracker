"use client";

import { useState } from "react";

import { useAccountOptions } from "./useAccountOptions";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useSettings } from "@/hooks/useSettings";
import {
  accountAccepts,
  preferredAccountCurrency,
} from "@/lib/accountCurrencies";
import { useRates } from "@/hooks/useRates";
import { parseAmountInput } from "@/lib/currency";
import {
  aggregateFeesBySide,
  creditedPreview,
  clampCreditDate,
  parseFeeDrafts,
  sentPreview,
  transferSideCurrencies,
} from "@/lib/transfer";

import type { TransactionKind } from "@/types/db";

import type { FeeDraft } from "./transferFeeFields";

function originFee(id: string): FeeDraft {
  return { id, amount: "", payer: "origin" };
}

export function useTransferDraft({
  txSource,
  txCurrency,
  txAmount,
  sentOn,
  active,
  pendingAllowed = true,
  txKind = "expense",
}: {
  txSource: string;
  txCurrency: string;
  txAmount: number;
  sentOn: string;
  active: boolean;
  pendingAllowed?: boolean;
  txKind?: TransactionKind;
}) {
  const { data: ratesData } = useRates();
  const accountCurrencies = useAccountCurrencies();
  const settings = useSettings();
  const [selected, setSelectedState] = useState("");
  const [allFees, setAllFees] = useState<FeeDraft[]>(() => [
    originFee("initial"),
  ]);
  const [receivedAmount, setReceivedAmount] = useState("");
  const [receivedCurrency, setReceivedCurrency] = useState(txCurrency);
  const [notReceivedChoice, setNotReceivedChoice] = useState(false);
  const [creditedOverride, setCreditedOn] = useState<string | null>(null);
  const notReceived = notReceivedChoice && pendingAllowed;
  const creditedOn = clampCreditDate(creditedOverride ?? sentOn, sentOn);
  const receivedOn = notReceived ? null : creditedOn;

  const originFees = allFees.filter((fee) => fee.payer === "origin");
  const fees = notReceived
    ? originFees.length > 0
      ? originFees
      : [originFee("pending")]
    : allFees;

  function setFees(next: FeeDraft[]) {
    setAllFees(
      notReceived
        ? [...next, ...allFees.filter((fee) => fee.payer !== "origin")]
        : next,
    );
  }

  const receivedRequired = !accountAccepts(
    accountCurrencies[selected],
    txCurrency,
  );

  function setSelected(next: string) {
    setSelectedState(next);
    const allowed = accountCurrencies[next];
    setReceivedCurrency(
      accountAccepts(allowed, txCurrency)
        ? txCurrency
        : (preferredAccountCurrency(allowed, settings.currencies) ??
            txCurrency),
    );
  }

  function resetDestination() {
    setSelectedState("");
    setAllFees([originFee(crypto.randomUUID())]);
    setReceivedAmount("");
    setReceivedCurrency(txCurrency);
  }

  function reset() {
    resetDestination();
    setNotReceivedChoice(false);
    setCreditedOn(null);
  }

  const sources = useAccountOptions(txSource, active, resetDestination);

  const parsedReceived = parseAmountInput(receivedAmount);
  const received =
    !notReceived && parsedReceived !== null && receivedCurrency !== txCurrency
      ? { amount: parsedReceived, currency: receivedCurrency }
      : null;
  const counterpartCurrency =
    !notReceived && (parsedReceived !== null || receivedRequired)
      ? receivedCurrency
      : txCurrency;
  const { origin: originCurrency, destination: destinationCurrency } =
    transferSideCurrencies(txKind, txCurrency, counterpartCurrency);

  const feeEntries = parseFeeDrafts(fees, parseAmountInput);

  const bySide = aggregateFeesBySide(
    feeEntries,
    originCurrency,
    destinationCurrency,
  );
  const preview =
    txKind === "income"
      ? sentPreview({
          amount: txAmount,
          currency: txCurrency,
          fees: bySide,
          sent: received,
        })
      : creditedPreview({
          debited: txAmount,
          fees: bySide,
          sourceCurrency: txCurrency,
          destinationCurrency: counterpartCurrency,
          received,
          rates: ratesData?.rates ?? null,
        });

  return {
    sources,
    selected,
    setSelected,
    fees,
    setFees,
    receivedAmount,
    setReceivedAmount,
    receivedCurrency,
    setReceivedCurrency,
    originCurrency,
    destinationCurrency,
    received,
    receivedRequired: receivedRequired && !notReceived,
    notReceived,
    setNotReceived: setNotReceivedChoice,
    creditedOn,
    setCreditedOn,
    receivedOn,
    bySide,
    preview,
    reset,
  };
}
