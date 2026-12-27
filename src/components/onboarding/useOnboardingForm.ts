"use client";

import { useState } from "react";

import { useQuickAddForm } from "@/components/transactions/useQuickAddForm";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useAddAccount } from "@/hooks/useAddAccount";
import { useServerAction } from "@/hooks/useServerAction";
import { acceptedCurrencies } from "@/lib/accountCurrencies";
import { skipOnboarding } from "@/lib/actions/settings";
import { roundToScale } from "@/lib/currency";
import { CURRENCY_CODES } from "@/lib/constants/currencies";

export function useOnboardingForm(initialSource: string, sources: string[]) {
  const [source, setSource] = useState(initialSource);
  const options = sources.includes(source) ? sources : [...sources, source];
  const declared = useAccountCurrencies();
  const account = useAddAccount(setSource);
  const { run, pending } = useServerAction();
  const [clearedFor, setClearedFor] = useState<string>();
  const [totalsCurrency, setTotalsCurrency] = useState<string>();
  const expense = useQuickAddForm({
    source,
    onboarding: {
      baseCurrency: totalsCurrency,
      currencies: acceptedCurrencies(declared[source], CURRENCY_CODES),
    },
  });

  function checkAmount(currency: string) {
    const amount = expense.numericAmount;
    if (amount && roundToScale(amount, currency) !== amount) {
      expense.setAmount("");
      setClearedFor(currency);
    }
  }

  return {
    source,
    options,
    setSource: (next: string) => {
      if (!options.includes(next)) return;
      const allowed = declared[next];
      if (allowed?.length && !allowed.includes(expense.currency))
        checkAmount(allowed[0]);
      setSource(next);
    },
    setCurrency: (next: string) => {
      if (!expense.currencies.includes(next)) return;
      checkAmount(next);
      expense.setCurrency(next);
    },
    expense,
    amountCleared: clearedFor === expense.currency,
    setAmount: (value: string) => {
      setClearedFor(undefined);
      expense.setAmount(value);
    },
    account,
    busy: pending || expense.pending || account.pending,
    totalsCurrency: totalsCurrency ?? expense.currency,
    setTotalsCurrency,
    skip: () => run(skipOnboarding),
  };
}
