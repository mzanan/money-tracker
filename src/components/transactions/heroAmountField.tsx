"use client";

import { AmountInput } from "@/components/ui/amountInput";
import { CurrencySelect } from "@/components/ui/currencySelect";

export function HeroAmountField({
  id,
  value,
  onChange,
  currency,
  currencies,
  onCurrencyChange,
  CurrencyControl = CurrencySelect,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  currency: string;
  currencies: string[];
  onCurrencyChange: (value: string) => void;
  CurrencyControl?: typeof CurrencySelect;
  autoFocus?: boolean;
}) {
  return (
    <div className="bg-surface-2 focus-within:ring-ring/50 flex h-16 items-center gap-2 rounded-xl px-4 transition-shadow focus-within:ring-3">
      <AmountInput
        id={id}
        data-autofocus={autoFocus || undefined}
        autoComplete="off"
        placeholder="0"
        value={value}
        onChange={onChange}
        currency={currency}
        aria-label="Amount"
        variant="ghost"
        className="h-full min-w-0 flex-1 px-0 text-3xl font-semibold tabular-nums md:text-3xl"
        required
      />
      {currencies.length > 1 ? (
        <CurrencyControl
          value={currency}
          onValueChange={onCurrencyChange}
          currencies={currencies}
          ariaLabel="Currency"
          variant="ghost"
          className="text-muted-foreground h-9 shrink-0 px-1 text-sm font-medium"
        />
      ) : (
        <span className="text-muted-foreground shrink-0 text-sm font-medium">
          {currency}
        </span>
      )}
    </div>
  );
}
