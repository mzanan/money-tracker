"use client";

import { useNumberFormat } from "@/hooks/useNumberFormat";
import { AmountCurrencyField } from "@/components/ui/amountCurrencyField";

import { TransferFeeFields } from "./transferFeeFields";

import type { FeeDraft } from "./transferFeeFields";
import { receivedFieldLabel, type CreditedPreview } from "@/lib/transfer";

export function TransferFeeSection({
  idPrefix,
  fees,
  onFeesChange,
  sourceCurrency,
  destinationCurrency,
  currencies,
  receivedAmount,
  onReceivedAmountChange,
  receivedCurrency,
  onReceivedCurrencyChange,
  receivedRequired = false,
  preview,
  txKind = "expense",
  pending = false,
}: {
  idPrefix: string;
  fees: FeeDraft[];
  onFeesChange: (fees: FeeDraft[]) => void;
  sourceCurrency: string;
  destinationCurrency: string;
  currencies: string[];
  receivedAmount: string;
  onReceivedAmountChange: (value: string) => void;
  receivedCurrency: string;
  onReceivedCurrencyChange: (value: string) => void;
  receivedRequired?: boolean;
  preview: CreditedPreview | null;
  txKind?: "expense" | "income";
  pending?: boolean;
}) {
  const { money, display } = useNumberFormat();
  const isIncome = txKind === "income";
  return (
    <>
      <TransferFeeFields
        idPrefix={idPrefix}
        fees={fees}
        onChange={onFeesChange}
        sourceCurrency={sourceCurrency}
        destinationCurrency={destinationCurrency}
        originOnly={pending}
      />
      {!pending && (
        <AmountCurrencyField
          id={`${idPrefix}-received`}
          label={receivedFieldLabel(isIncome, receivedRequired)}
          value={receivedAmount}
          onChange={onReceivedAmountChange}
          currency={receivedCurrency}
          onCurrencyChange={onReceivedCurrencyChange}
          currencies={currencies}
          currencyAriaLabel={isIncome ? "Sent currency" : "Received currency"}
        />
      )}
      {preview && !pending && (
        <p className="text-muted-foreground text-sm">
          {isIncome ? "Sender sent" : "Recipient gets"}{" "}
          {money(preview.credited, preview.currency)}
          {preview.impliedRate !== null &&
            `, rate ${display(preview.impliedRate.toPrecision(6))}`}
        </p>
      )}
    </>
  );
}
