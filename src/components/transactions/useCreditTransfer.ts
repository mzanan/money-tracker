"use client";

import { useState } from "react";

import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings, useToday } from "@/hooks/useSettings";
import { accountCurrencyOptions } from "@/lib/accountCurrencies";
import { creditTransfer } from "@/lib/actions/transferCredit";
import { parseAmountInput } from "@/lib/currency";
import type { PendingTransfer } from "@/lib/ledger/movements";
import {
  clampCreditDate,
  creditCurrencies,
  creditReceivedDefault,
} from "@/lib/transfer";

export function useCreditTransfer({
  transfer,
  onDone,
}: {
  transfer: PendingTransfer;
  onDone: () => void;
}) {
  const settings = useSettings();
  const accountCurrencies = useAccountCurrencies();
  const { run, pending } = useServerAction();
  const currencies = accountCurrencyOptions(
    accountCurrencies[transfer.to],
    creditCurrencies(transfer.currency, settings.currencies),
  );
  const defaultCurrency = currencies.includes(transfer.currency)
    ? transfer.currency
    : currencies[0];
  const today = useToday();
  const [creditedOn, setCreditedOn] = useState(
    clampCreditDate(today, transfer.sentOn),
  );
  const [receivedCurrency, setReceivedCurrencyState] =
    useState(defaultCurrency);
  const [receivedAmount, setReceivedAmountState] = useState(() =>
    creditReceivedDefault(transfer, defaultCurrency, 0),
  );
  const [receivedTouched, setReceivedTouched] = useState(false);
  const [fee, setFeeState] = useState("");

  const amount = parseAmountInput(receivedAmount);
  const feeAmount = parseAmountInput(fee) ?? 0;

  function setReceivedAmount(next: string) {
    setReceivedTouched(true);
    setReceivedAmountState(next);
  }

  function setReceivedCurrency(next: string) {
    setReceivedCurrencyState(next);
    setReceivedTouched(false);
    setFeeState("");
    setReceivedAmountState(creditReceivedDefault(transfer, next, 0));
  }

  function setFee(next: string) {
    setFeeState(next);
    if (!receivedTouched) {
      setReceivedAmountState(
        creditReceivedDefault(
          transfer,
          receivedCurrency,
          parseAmountInput(next) ?? 0,
        ),
      );
    }
  }

  function submit() {
    if (amount === null || amount <= 0) return;
    run(
      () =>
        creditTransfer(transfer.id, {
          creditedOn,
          received: { amount, currency: receivedCurrency },
          destinationFee: feeAmount,
        }),
      { success: "Marked as credited", onSuccess: onDone },
    );
  }

  return {
    creditedOn,
    setCreditedOn,
    receivedAmount,
    setReceivedAmount,
    receivedCurrency,
    setReceivedCurrency,
    fee,
    setFee,
    currencies,
    canSubmit: amount !== null && amount > 0 && !pending,
    pending,
    submit,
  };
}
