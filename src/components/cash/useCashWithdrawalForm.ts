"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useManualSubmission } from "@/hooks/useManualSubmission";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings, useTimezone } from "@/hooks/useSettings";
import { preferredAccountCurrency } from "@/lib/accountCurrencies";
import { recordCashWithdrawal } from "@/lib/actions/cash";
import { parseAmountInput } from "@/lib/currency";
import { todayInTz } from "@/lib/dates";

export function useCashWithdrawalForm(sources: string[], onDone?: () => void) {
  const settings = useSettings();
  const timezone = useTimezone();
  const { run, pending } = useServerAction();
  const prepareSubmission = useManualSubmission();

  const [amount, setAmount] = useState("");
  const [currency, setCurrencyState] = useState(
    settings.currencies[1] ?? settings.currencies[0],
  );
  const accountCurrencies = useAccountCurrencies();
  const chargedFor = (account: string) =>
    preferredAccountCurrency(
      accountCurrencies[account],
      settings.currencies,
      currency,
    ) ?? settings.currencies[0];
  const [chargedCurrency, setChargedCurrencyState] = useState(() =>
    chargedFor(sources[0] ?? ""),
  );
  const [total, setTotal] = useState("");
  const [rate, setRate] = useState("");
  const [fee, setFee] = useState("");
  const [source, setSourceState] = useState(sources[0] ?? "");

  function setSource(value: string) {
    setSourceState(value);
    setChargedCurrency(chargedFor(value));
  }
  const [date, setDate] = useState(() => todayInTz(timezone));

  const needsCharge = chargedCurrency !== currency;
  const totalFilled = parseAmountInput(total) !== null;
  const rateFilled = parseAmountInput(rate) !== null;
  const feeFilled = parseAmountInput(fee) !== null;

  function setCurrency(value: string) {
    setCurrencyState(value);
    setTotal("");
    setRate("");
  }

  function setChargedCurrency(value: string) {
    setChargedCurrencyState(value);
    setTotal("");
    setRate("");
    setFee("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseAmountInput(amount);
    if (parsed === null) {
      toast.error("Enter an amount");
      return;
    }
    if (!source) {
      toast.error("Pick an account");
      return;
    }
    if (needsCharge && !totalFilled && !rateFilled) {
      toast.error("Enter the total charged or the exchange rate");
      return;
    }
    const parsedTotal = totalFilled ? parseAmountInput(total) : null;
    const parsedRate = rateFilled ? parseAmountInput(rate) : null;
    const parsedFee = feeFilled ? parseAmountInput(fee) : null;
    run(
      prepareSubmission((submissionId) =>
        recordCashWithdrawal({
          submissionId,
          amount: parsed,
          currency,
          source,
          occurredOn: date,
          chargedCurrency,
          total: parsedTotal ?? undefined,
          rate: parsedRate ?? undefined,
          fee: parsedFee ?? undefined,
        }),
      ),
      {
        success: "Withdrawal recorded",
        onSuccess: () => {
          setAmount("");
          setTotal("");
          setRate("");
          setFee("");
          onDone?.();
        },
      },
    );
  }

  return {
    currencies: settings.currencies,
    amount,
    setAmount,
    currency,
    setCurrency,
    chargedCurrency,
    setChargedCurrency,
    total,
    setTotal,
    rate,
    setRate,
    fee,
    setFee,
    needsCharge,
    totalFilled,
    rateFilled,
    source,
    setSource,
    date,
    setDate,
    pending,
    handleSubmit,
  };
}
