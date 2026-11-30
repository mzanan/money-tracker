"use client";

import { AmountInput } from "@/components/ui/amountInput";
import { CurrencySelect } from "@/components/ui/currencySelect";

export function HeroAmountField({
  id,
  value,
  onChange,
  currency,
  symbol,
  currencies,
  onCurrencyChange,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  currency: string;
  symbol: string;
  currencies: string[];
  onCurrencyChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div className="bg-surface-2 focus-within:ring-ring/50 flex h-16 items-center gap-2 rounded-xl px-4 transition-shadow focus-within:ring-3">
      <label
        htmlFor={id}
        className="text-muted-foreground shrink-0 text-2xl tabular-nums"
      >
        {symbol}
      </label>
      <AmountInput
        id={id}
        data-autofocus={autoFocus || undefined}
        autoComplete="off"
        placeholder="0"
        value={value}
        onChange={onChange}
        currency={currency}
        aria-label="Amount"
        className="h-full min-w-0 flex-1 border-none bg-transparent px-0 text-3xl font-semibold tabular-nums shadow-none focus-visible:ring-0 md:text-3xl dark:bg-transparent"
        required
      />
      {currencies.length > 1 ? (
        <CurrencySelect
          value={currency}
          onValueChange={onCurrencyChange}
          currencies={currencies}
          ariaLabel="Currency"
          className="text-muted-foreground h-9 shrink-0 border-none bg-transparent px-1 text-sm font-medium shadow-none dark:bg-transparent"
        />
      ) : (
        <span className="text-muted-foreground shrink-0 text-sm font-medium">
          {currency}
        </span>
      )}
    </div>
  );
}
