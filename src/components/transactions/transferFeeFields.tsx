"use client";

import { PlusIcon, XIcon } from "lucide-react";

import { AmountField } from "@/components/ui/amountCurrencyField";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { FeePayer } from "@/lib/transfer";

export interface FeeDraft {
  id: string;
  amount: string;
  payer: FeePayer;
}

export const MAX_TRANSFER_FEES = 2;

export function TransferFeeFields({
  fees,
  onChange,
  sourceCurrency,
  destinationCurrency,
  idPrefix,
  originOnly = false,
  allowExtraCharge = false,
}: {
  fees: FeeDraft[];
  onChange: (fees: FeeDraft[]) => void;
  sourceCurrency: string;
  destinationCurrency: string;
  idPrefix: string;
  originOnly?: boolean;
  allowExtraCharge?: boolean;
}) {
  function update(index: number, patch: Partial<FeeDraft>) {
    onChange(fees.map((fee, i) => (i === index ? { ...fee, ...patch } : fee)));
  }

  return (
    <div className="grid gap-3">
      {fees.map((fee, index) => {
        const currency =
          fee.payer === "origin" ? sourceCurrency : destinationCurrency;
        return (
          <div key={fee.id} className="flex items-end gap-2">
            <AmountField
              id={`${idPrefix}-fee-${index}`}
              label={`Fee (${currency})`}
              value={fee.amount}
              onChange={(amount) => update(index, { amount })}
              currency={currency}
            />
            {!originOnly && (
              <div className="grid min-w-0 flex-1 gap-1.5">
                <Label htmlFor={`${idPrefix}-fee-payer-${index}`}>
                  Charged by
                </Label>
                <Select
                  value={fee.payer}
                  onValueChange={(payer) =>
                    update(index, { payer: payer as FeePayer })
                  }
                >
                  <SelectTrigger
                    id={`${idPrefix}-fee-payer-${index}`}
                    variant="filled"
                    className="w-full min-w-0"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="origin">Origin</SelectItem>
                    <SelectItem value="destination">Destination</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {fees.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Remove fee"
                onClick={() => onChange(fees.filter((_, i) => i !== index))}
              >
                <XIcon />
              </Button>
            )}
          </div>
        );
      })}
      {(!originOnly || allowExtraCharge) && fees.length < MAX_TRANSFER_FEES && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="justify-self-start"
          onClick={() =>
            onChange([
              ...fees,
              {
                id: crypto.randomUUID(),
                amount: "",
                payer: originOnly ? "origin" : "destination",
              },
            ])
          }
        >
          <PlusIcon />
          Add fee
        </Button>
      )}
    </div>
  );
}
