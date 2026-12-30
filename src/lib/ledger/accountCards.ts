import type { AccountCurrencies } from "@/lib/accountCurrencies";
import { ALL_SOURCES } from "@/lib/constants/sources";
import {
  balanceDisplayCurrency,
  scopeBalanceDetail,
  type BalanceInput,
} from "@/lib/ledger/scope";
import type { RatesByDate } from "@/types/ledger";

export interface AccountCardBalance {
  source: string;
  currency: string;
  total: number;
  totalInBase: number | null;
  incomplete: boolean;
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
  movements: BalanceInput;
  accountCurrencies: AccountCurrencies;
  baseCurrency: string;
  ratesByDate: RatesByDate;
  asOf: string;
  heldSources: ReadonlySet<string>;
}): AccountCardBalance[] {
  return [ALL_SOURCES, ...sources].map((source) => {
    const currency = balanceDisplayCurrency(
      movements,
      source,
      accountCurrencies,
      baseCurrency,
    );
    const detailIn = (code: string) =>
      scopeBalanceDetail(
        movements,
        source,
        code,
        ratesByDate,
        asOf,
        heldSources,
      );
    const own = detailIn(currency);
    const inBase = currency === baseCurrency ? null : detailIn(baseCurrency);
    return {
      source,
      currency,
      total: own.total,
      incomplete: own.unrated.length > 0,
      totalInBase: inBase?.total ?? null,
      unrated: [...new Set([...own.unrated, ...(inBase?.unrated ?? [])])],
    };
  });
}

export function unratedNote(codes: ReadonlyArray<string>): string | null {
  return codes.length === 0 ? null : `No rate for ${codes.join(", ")}`;
}
