import type { AccountCurrencies } from "@/lib/accountCurrencies";
import { ALL_SOURCES } from "@/lib/constants/sources";
import {
  balanceDisplayCurrency,
  scopeBalance,
  scopedMovements,
} from "@/lib/ledger/scope";
import type { Movement, RatesByDate } from "@/types/ledger";

export interface AccountCardBalance {
  source: string;
  currency: string;
  total: number;
  totalInBase: number | null;
}

export function accountCardBalances({
  sources,
  movements,
  accountCurrencies,
  baseCurrency,
  ratesByDate,
  asOf,
  heldSources,
}: {
  sources: ReadonlyArray<string>;
  movements: ReadonlyArray<Movement>;
  accountCurrencies: AccountCurrencies;
  baseCurrency: string;
  ratesByDate: RatesByDate;
  asOf: string;
  heldSources: ReadonlySet<string>;
}): AccountCardBalance[] {
  return [ALL_SOURCES, ...sources].map((source) => {
    const scoped = scopedMovements(movements, source);
    const currency = balanceDisplayCurrency(
      scoped,
      source,
      accountCurrencies,
      baseCurrency,
    );
    const balanceIn = (code: string) =>
      scopeBalance(scoped, source, code, ratesByDate, asOf, heldSources);
    return {
      source,
      currency,
      total: balanceIn(currency),
      totalInBase: currency === baseCurrency ? null : balanceIn(baseCurrency),
    };
  });
}
