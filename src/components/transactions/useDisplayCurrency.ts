"use client";

import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useSettings } from "@/hooks/useSettings";
import { scopeDisplayCurrency } from "@/lib/ledger/scope";

import type { BalanceInput, MovementScope } from "@/lib/ledger/scope";
import type { RatesByDate } from "@/types/ledger";

export function useDisplayCurrency(
  movements: BalanceInput,
  scope: MovementScope,
  ratesByDate?: RatesByDate,
): string {
  const settings = useSettings();
  const accountCurrencies = useAccountCurrencies();
  return scopeDisplayCurrency(
    movements,
    scope,
    accountCurrencies,
    settings.base_currency,
    ratesByDate,
  );
}
