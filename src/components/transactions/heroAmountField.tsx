"use client";

import { AmountInput } from "@/components/ui/amountInput";
import { CurrencySelect } from "@/components/ui/currencySelect";

export function HeroAmountField({
  id,
  label,
  value,
  onChange,
  currency,
  currencies,
  onCurrencyChange,
  autoFocus,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  currency: string;
  currencies: string[];
  onCurrencyChange: (value: string) => void;
  autoFocus?: boolean;
}) {
  return (
    <div
      data-slot="entry-amount"
      className="bg-entry-amount focus-within:ring-ring/50 px-4 py-3 transition-shadow focus-within:ring-3"
    >
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex h-12 items-center gap-2">
        <AmountInput
          data-entry-amount=""
          id={id}
          data-autofocus={autoFocus || undefined}
          autoComplete="off"
          placeholder="0"
          value={value}
          onChange={onChange}
          currency={currency}
          variant="ghost"
          className="h-full min-w-0 flex-1 px-0 text-3xl font-semibold tabular-nums placeholder:text-current/65 md:text-3xl"
          required
        />
        {currencies.length > 1 ? (
          <CurrencySelect
            value={currency}
            onValueChange={onCurrencyChange}
            currencies={currencies}
            ariaLabel="Currency"
            variant="ghost"
            className="shrink-0 bg-white/10 [&_svg]:text-current"
          />
        ) : (
          <span className="shrink-0 text-sm font-medium">{currency}</span>
        )}
      </div>
    </div>
  );
}
