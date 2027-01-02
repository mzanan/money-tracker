import { ActionError } from "@/lib/actionError";
import { assetRef, openingRef, type AccountRef } from "@/lib/ledger/accounts";
import { fromMinor } from "@/lib/ledger/amounts";
import { minorOf, pair } from "@/lib/ledger/builders";
import { emptyDraft, type LedgerDraft } from "@/lib/ledger/posting";
import type { ScaleOf } from "@/lib/ledger/scale";
import type { DebtPayment, OpenDebt } from "@/lib/schemas/debt";

export function debtMinor(amount: number, currency: string, scaleOf: ScaleOf) {
  if (amount === 0) return 0;
  const minor = minorOf({ amount, currency }, scaleOf);
  if (
    minor < 0 ||
    !Number.isSafeInteger(minor) ||
    fromMinor(minor, scaleOf(currency)) !== amount
  ) {
    throw new ActionError("Invalid debt amount");
  }
  return minor;
}

export function debtOpening(input: OpenDebt, scaleOf: ScaleOf) {
  const { balance, nextDue, currency } = input;
  scaleOf(currency);
  const initial =
    balance === null ? null : debtMinor(balance, currency, scaleOf);
  const due =
    nextDue?.amount == null
      ? null
      : debtMinor(nextDue.amount, currency, scaleOf);
  if (
    nextDue &&
    (initial === 0 || (initial !== null && due !== null && due > initial))
  ) {
    throw new ActionError("Payment due exceeds the outstanding balance");
  }
  return { initial, due };
}

export function debtDraft(
  debt: { key: string; currency: string; creditor: string },
  amount: number,
  day: string,
  payment?: DebtPayment,
): LedgerDraft {
  const { key, currency, creditor } = debt;
  const liability: AccountRef = { kind: "liability", key, currency };
  const [from, to] = payment
    ? [assetRef(payment.source, currency), liability]
    : [liability, openingRef(currency)];
  return {
    ...emptyDraft(day),
    note: creditor,
    lines: pair(from, to, amount, "amount", day),
    externalRefs: payment
      ? [{ origin: "debt", externalId: `payment:${payment.requestId}` }]
      : [],
  };
}

export interface DebtDue {
  due_on: string;
  amount_minor: number | null;
  paid: string;
}

export function pendingDue(dues: readonly DebtDue[]) {
  let future = dues.reduce((sum, due) => sum + BigInt(due.paid), BigInt(0));
  let available = future;
  for (const { due_on: on, amount_minor: amount, paid } of dues) {
    if (amount === null) return { on, minor: null };
    available -= BigInt(amount);
    if (available < BigInt(0)) return { on, minor: Number(-available) };
    future -= BigInt(paid);
    if (available > future) available = future;
  }
  return null;
}

export function debtSummary(
  row: {
    id: string;
    creditor: string;
    currency: string;
    known: boolean;
    net: string;
    paid: string;
  },
  dues: readonly DebtDue[],
  scaleOf: ScaleOf,
  entries: readonly {
    id: string;
    on: string;
    minor: number;
    source?: string | null;
    paymentRef?: string | null;
  }[],
) {
  const { id, creditor, currency, known } = row;
  const scale = scaleOf(currency);
  const outstanding = known ? 0 - Number(row.net) : null;
  const balance = outstanding === null ? null : fromMinor(outstanding, scale);
  const due = balance === 0 ? null : pendingDue(dues);
  const nextDue = due && {
    on: due.on,
    amount:
      due.minor === null
        ? null
        : fromMinor(Math.min(due.minor, outstanding ?? due.minor), scale),
  };
  const paid = fromMinor(Number(row.paid), scale);
  const starting = known
    ? fromMinor(Number(BigInt(row.paid) - BigInt(row.net)), scale)
    : null;
  const history = entries.map(({ id, on, minor, source, paymentRef }) => ({
    id,
    on,
    amount: fromMinor(minor, scale),
    ...(source && paymentRef?.startsWith("payment:")
      ? {
          correction: {
            source,
            requestId: paymentRef.slice("payment:".length),
          },
        }
      : {}),
  }));
  return { id, creditor, currency, balance, nextDue, starting, paid, history };
}
