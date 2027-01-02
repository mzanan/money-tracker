"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useManualSubmission } from "@/hooks/useManualSubmission";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings, useTimezone } from "@/hooks/useSettings";
import { accountCurrencyOptions } from "@/lib/accountCurrencies";
import { recordCashExchange } from "@/lib/actions/cash";
import { parseAmountInput } from "@/lib/currency";
import { todayInTz } from "@/lib/dates";

export function useCashExchangeForm(onDone?: () => void) {
  const settings = useSettings();
  const currencies = accountCurrencyOptions(undefined, settings.currencies);
  const timezone = useTimezone();
  const { run, pending } = useServerAction();
  const prepareSubmission = useManualSubmission();

  const [outAmount, setOutAmount] = useState("");
  const [outCurrency, setOutCurrency] = useState(settings.currencies[0]);
  const [inAmount, setInAmount] = useState("");
  const [inCurrency, setInCurrency] = useState(currencies[1]);
  const [date, setDate] = useState(() => todayInTz(timezone));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const out = parseAmountInput(outAmount);
    const incoming = parseAmountInput(inAmount);
    if (out === null || incoming === null) {
      toast.error("Enter both amounts");
      return;
    }
    run(
      prepareSubmission((submissionId) =>
        recordCashExchange({
          submissionId,
          outAmount: out,
          outCurrency,
          inAmount: incoming,
          inCurrency,
          occurredOn: date,
        }),
      ),
      {
        success: `Exchanged ${outCurrency} → ${inCurrency}`,
        onSuccess: () => {
          setOutAmount("");
          setInAmount("");
          onDone?.();
        },
      },
    );
  }

  return {
    currencies,
    outAmount,
    setOutAmount,
    outCurrency,
    setOutCurrency,
    inAmount,
    setInAmount,
    inCurrency,
    setInCurrency,
    date,
    setDate,
    pending,
    handleSubmit,
  };
}
