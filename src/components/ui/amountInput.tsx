"use client";

import { useAmountInput } from "@/hooks/useAmountInput";
import { amountInputScale } from "@/lib/currency";
import type { AmountPrecision } from "@/types/amount";
import { cn, omitKeys } from "@/lib/utils";

import { Input } from "./input";

type InputProps = React.ComponentProps<typeof Input>;

type AmountInputProps = Omit<
  InputProps,
  "value" | "onChange" | "onKeyDown" | "ref" | "inputMode"
> & {
  value: string;
  onChange: (raw: string) => void;
} & AmountPrecision;

export function AmountInput({
  value,
  onChange,
  className,
  ...rest
}: AmountInputProps) {
  const props = omitKeys(rest, ["currency", "decimals"]);
  const { ref, handleChange, handleBlur, display, invalid, error } =
    useAmountInput(value, onChange, amountInputScale(rest));

  return (
    <>
      <Input
        {...props}
        ref={ref}
        data-amount-input=""
        inputMode="decimal"
        value={display}
        aria-invalid={invalid || props["aria-invalid"]}
        onBlur={(event) => {
          handleBlur();
          props.onBlur?.(event);
        }}
        onChange={handleChange}
        className={cn("tabular-nums", className)}
      />
      {invalid && (
        <span role="alert" className="sr-only">
          {error}
        </span>
      )}
    </>
  );
}
