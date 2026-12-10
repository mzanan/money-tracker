"use client";

import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useSettings } from "@/hooks/useSettings";
import { scopeDisplayCurrency } from "@/lib/ledger/scope";

import type { MovementScope } from "@/lib/ledger/scope";
import type { Movement } from "@/types/ledger";

export function useDisplayCurrency(
  movements: ReadonlyArray<Movement>,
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
