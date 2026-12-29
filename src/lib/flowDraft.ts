import { currencyDisplayDecimals } from "@/lib/constants/currencies";
import { toInputDigits } from "@/lib/currency";
import type { TransactionKind } from "@/types/db";
import type { FlowFields } from "@/lib/schemas/transaction";

export interface FlowDraft {
  kind: TransactionKind;
  currency: string;
  amount: string;
}

export function flowDraftOf(seed: FlowFields): FlowDraft {
  const digits = toInputDigits(seed.amount, seed.currency);
  const [whole, fraction] = digits.split(".");
  const amount = fraction
    ? whole + "." + fraction.padEnd(currencyDisplayDecimals(seed.currency), "0")
    : digits;
  return {
    kind: seed.kind,
    currency: seed.currency,
    amount,
  };
}

export function flowEdited(seed: FlowDraft, draft: FlowDraft): boolean {
  return (
    seed.kind !== draft.kind ||
    seed.currency !== draft.currency ||
    seed.amount !== draft.amount
  );
}
