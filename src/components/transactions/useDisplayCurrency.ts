"use client";

import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useSettings } from "@/hooks/useSettings";
import { scopeDisplayCurrency } from "@/lib/ledger/scope";

import type { MovementScope } from "@/lib/ledger/scope";
import type { BalanceInput } from "@/lib/ledger/scope";

export function useDisplayCurrency(
  movements: BalanceInput,
  scope: MovementScope,
): string {
  const settings = useSettings();
  const accountCurrencies = useAccountCurrencies();
  return scopeDisplayCurrency(
    movements,
    scope,
    accountCurrencies,
    settings.base_currency,
  );
}
