"use client";

import { AmountInput } from "@/components/ui/amountInput";
import { CurrencySelect } from "@/components/ui/currencySelect";
import { useNumberFormat } from "@/hooks/useNumberFormat";

export function HeroAmountField({
  id,
  label,
  value,
  onChange,
  currency,
  currencies,
  onCurrencyChange,
  autoFocus,
  disabled,
  placeholder,
  children,
  footer,
  currencyLabel,
  currencyFirst = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  currency: string;
  currencies: string[];
  onCurrencyChange: (value: string) => void;
  autoFocus?: boolean;
  disabled?: boolean;
  placeholder?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  currencyLabel?: string;
  currencyFirst?: boolean;
}) {
  const { formatEdit } = useNumberFormat();
  const characters = currencyFirst
    ? (formatEdit(value) || value || placeholder || "").length
    : 0;
  const unit =
    currencies.length > 1 ? (
      <CurrencySelect
        disabled={disabled}
        value={currency}
        onValueChange={onCurrencyChange}
        currencies={currencies}
        ariaLabel={currencyLabel ?? "Currency"}
        variant={currencyFirst ? "default" : "ghost"}
        className={
          currencyFirst
            ? "shrink-0 px-3 font-semibold data-[size=default]:h-11 dark:bg-transparent [&_svg]:text-current"
            : "bg-muted shrink-0 [&_svg]:text-current"
        }
      />
    ) : (
      <span className="shrink-0 text-sm font-medium">{currency}</span>
    );
  const amount = (
    <AmountInput
      disabled={disabled}
      data-entry-amount=""
      id={id}
      data-autofocus={autoFocus || undefined}
      autoComplete="off"
      placeholder={placeholder ?? "0"}
      value={value}
      onChange={onChange}
      currency={currency}
      variant="ghost"
      className="h-full min-w-0 flex-1 px-0 text-3xl font-semibold tabular-nums placeholder:text-current/65 md:text-3xl"
      style={
        characters
          ? {
              fontSize: `clamp(1rem, calc(100cqi / (${characters} * 0.65)), var(--text-3xl))`,
            }
          : undefined
      }
      required={placeholder === undefined}
    />
  );
  return (
    <div
      data-slot="entry-amount"
      className={`bg-entry-amount focus-within:ring-ring/50 px-4 transition-shadow focus-within:ring-3 ${children ? "py-2" : "py-3"}`}
    >
      {children}
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {currencyFirst ? (
        <div className="flex h-12 items-center gap-2.5">
          {unit}
          <div className="@container flex h-full min-w-0 flex-1">{amount}</div>
        </div>
      ) : (
        <div className="flex h-12 items-center gap-2">
          {amount}
          {unit}
        </div>
      )}
      {footer}
    </div>
  );
}
