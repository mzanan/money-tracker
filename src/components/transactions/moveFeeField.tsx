"use client";

import { useRef } from "react";
import { PlusIcon, XIcon } from "lucide-react";
import { AmountInput } from "@/components/ui/amountInput";
import { Button } from "@/components/ui/button";
import type { FeePayer } from "@/lib/transfer";
import type { FeeDraft } from "./transferFeeFields";

export function MoveFeeField({
  id,
  payer,
  currency,
  fees,
  onChange,
  onAdd,
}: {
  id: string;
  payer: FeePayer;
  currency: string;
  fees: FeeDraft[];
  onChange: (fees: FeeDraft[]) => void;
  onAdd: (payer: FeePayer) => void;
}) {
  const focusAfterRemove = useRef(false);
  const fee = fees.find((f) => f.payer === payer);
  const side = payer === "origin" ? "sending" : "receiving";
  if (!fee) {
    return (
      <Button
        type="button"
        variant="link"
        className="h-11 gap-1 px-0"
        ref={(button) => {
          if (button && focusAfterRemove.current) {
            focusAfterRemove.current = false;
            button.focus();
          }
        }}
        onClick={() => onAdd(payer)}
      >
        <PlusIcon /> Add {side} fee
      </Button>
    );
  }
  function remove() {
    focusAfterRemove.current = true;
    onChange(fees.filter((f) => f.payer !== payer));
  }
  return (
    <div className="my-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <label
        htmlFor={id}
        className="min-w-23 text-sm font-medium first-letter:uppercase"
      >
        {side} fee
      </label>
      <div className="flex min-w-0 flex-auto items-center">
        <label
          htmlFor={id}
          className="border-input focus-within:ring-ring/50 flex min-w-0 flex-auto items-center gap-2 rounded-[var(--radius)] border px-2 focus-within:ring-2"
        >
          <span className="text-muted-foreground shrink-0 text-xs">
            {currency}
          </span>
          <AmountInput
            autoFocus
            id={id}
            currency={currency}
            value={fee.amount}
            onChange={(amount) =>
              onChange(
                fees.map((f) => (f.payer === payer ? { ...f, amount } : f)),
              )
            }
            onFocus={(event) => event.currentTarget.select()}
            size={6}
            className="field-sizing-content h-11 w-auto min-w-0 flex-auto scroll-mb-40 px-0 text-left"
            variant="ghost"
            placeholder="0"
          />
        </label>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground size-11"
          aria-label={`Remove ${side} fee`}
          onClick={remove}
        >
          <XIcon />
        </Button>
      </div>
    </div>
  );
}
