import type { AccountCurrencies } from "@/lib/accountCurrencies";
import { ALL_SOURCES } from "@/lib/constants/sources";
import {
  balanceDisplayCurrency,
  scopeBalance,
  scopeBalanceDetail,
  scopedMovements,
} from "@/lib/ledger/scope";
import type { Movement, RatesByDate } from "@/types/ledger";

export interface AccountCardBalance {
  source: string;
  currency: string;
  total: number;
  totalInBase: number | null;
  unrated: string[];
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
    const { total, unrated } = scopeBalanceDetail(
      scoped,
      source,
      currency,
      ratesByDate,
      asOf,
      heldSources,
    );
    return {
      source,
      currency,
      total,
      totalInBase:
        currency === baseCurrency
          ? null
          : scopeBalance(
              scoped,
              source,
              baseCurrency,
              ratesByDate,
              asOf,
              heldSources,
            ),
      unrated,
    };
  });
}

export function unratedNote(codes: ReadonlyArray<string>): string | null {
  return codes.length === 0 ? null : `No rate for ${codes.join(", ")}`;
}
