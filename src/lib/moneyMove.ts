import {
  MANUAL_SOURCE,
  cashWithdrawalSources,
  resolveSourceLabel,
  type AccountLabels,
} from "./constants/sources";
import { EXTERNAL_ID_PREFIX } from "./externalIds";
import { parseAmountInput, roundToScale, toInputDigits } from "./currency";
import {
  aggregateFeesBySide,
  transferFeeAmountsError,
  type TransferFeeEntry,
} from "./transfer";
import { assetLines, isFeeLine, transferEnds } from "./ledger/movements";
import type { Movement } from "@/types/ledger";

export type MoveKind = "transfer" | "withdrawal";

export function moveDestinations(
  targets: string[],
  from: string,
  kind: MoveKind,
) {
  return targets.filter(
    (s) => s !== from && (kind === "transfer" || s === MANUAL_SOURCE),
  );
}

export function retainedMoveCurrencies(
  currency: string,
  target: string,
  origins: string[],
  destinations: string[],
) {
  return origins.includes(currency) && destinations.includes(target)
    ? { currency, target }
    : null;
}

export function moveCosts(
  charges: { origin: number; destination: number } | undefined,
  currency: string,
  target: string,
) {
  if (!charges) return [];
  const { origin, destination } = charges;
  return (
    currency === target
      ? [{ amount: roundToScale(origin + destination, currency), currency }]
      : [
          { amount: origin, currency },
          { amount: destination, currency: target },
        ]
  ).filter((cost) => cost.amount > 0);
}

export function initialRoute(
  sources: string[],
  selected: string,
  kind: MoveKind,
  targets = sources,
) {
  const banks = cashWithdrawalSources(sources);
  const eligible = kind === "withdrawal" ? banks : sources;
  const from = eligible.includes(selected)
    ? selected
    : banks.length === 1
      ? banks[0]
      : eligible.length === 1
        ? eligible[0]
        : "";
  const others = moveDestinations(targets, from, kind);
  return {
    from,
    to:
      kind === "withdrawal"
        ? MANUAL_SOURCE
        : others.length === 1
          ? others[0]
          : "",
  };
}

export function remainingMoveFee(
  sent: string,
  received: string,
  currency: string,
  target: string,
  fees: TransferFeeEntry[],
) {
  if (currency !== target) return "";
  const total = parseAmountInput(sent);
  const arrived = parseAmountInput(received);
  if (!total || !arrived) return "";
  const assigned = aggregateFeesBySide(fees, currency, target);
  const rest = roundToScale(
    total - arrived - assigned.origin - assigned.destination,
    currency,
  );
  return rest > 0 ? toInputDigits(rest, currency) : "";
}

export function quoteMove({
  sent,
  received,
  currency,
  target,
  fees,
  pending,
  automatic,
}: {
  sent: string;
  received: string;
  currency: string;
  target: string;
  fees: TransferFeeEntry[];
  pending: boolean;
  automatic: boolean;
}) {
  const total = parseAmountInput(sent);
  const arrived = parseAmountInput(received);
  const same = currency === target;
  if (!total || roundToScale(total, currency) !== total)
    return { error: "Enter a valid total." } as const;
  const inferred = same && automatic && !pending && fees.length === 0;
  if (
    !pending &&
    (!same || received !== "") &&
    (!arrived || roundToScale(arrived, target) !== arrived)
  )
    return { error: "Enter the amount received." } as const;
  if (!pending && same && arrived && arrived > total)
    return { error: "The amount received exceeds the total sent." } as const;
  const difference =
    same && arrived ? roundToScale(total - arrived, currency) : 0;
  const entries: TransferFeeEntry[] = inferred
    ? difference
      ? [{ amount: difference, payer: "origin" }]
      : []
    : fees;
  if (pending && entries.some((f) => f.payer === "destination"))
    return {
      error: "Remove the receiving fee until the money arrives.",
    } as const;
  const charges = aggregateFeesBySide(entries, currency, target);
  const credit = pending
    ? null
    : same
      ? roundToScale(total - charges.origin - charges.destination, target)
      : arrived;
  if (credit !== null && credit <= 0)
    return { error: "Fees must leave a positive amount." } as const;
  if (!pending && same && arrived && arrived !== credit)
    return {
      error: "Fees must match the difference.",
      expectedFees: difference,
    } as const;
  const error = transferFeeAmountsError({
    originFee: charges.origin,
    originCurrency: currency,
    originLegAmount: total,
    destinationFee: charges.destination,
    destinationCurrency: target,
    destinationLegAmount: credit ?? undefined,
  });
  if (error) return { error } as const;
  return { total, credit, entries, charges, error: null } as const;
}

export function moveBreakdown(movement: Movement) {
  if (movement.leg) return null;
  const ends = transferEnds(movement);
  if (!ends) return null;
  const from = assetLines(movement, ends.from);
  const to = assetLines(movement, ends.to);
  if (
    !from.length ||
    !to.length ||
    from.some((l) => l.currency !== from[0].currency) ||
    to.some((l) => l.currency !== to[0].currency)
  )
    return null;
  const fees = new Map<string, number>();
  for (const line of movement.lines.filter(isFeeLine))
    fees.set(line.currency, (fees.get(line.currency) ?? 0) + line.amount);
  return {
    sent: {
      amount: -from.reduce((a, l) => a + l.amount, 0),
      currency: from[0].currency,
    },
    received: {
      amount: to.reduce((a, l) => a + l.amount, 0),
      currency: to[0].currency,
    },
    fees: Array.from(fees, ([currency, amount]) => ({ currency, amount })),
  };
}

export function transferChange(movement: Movement, labels: AccountLabels) {
  const ends = transferEnds(movement);
  const mirror = movement.externalRefs.find((ref) =>
    ref.externalId.startsWith(EXTERNAL_ID_PREFIX.transfer),
  )?.origin;
  if (ends) {
    const from = resolveSourceLabel(ends.from, labels);
    const to = resolveSourceLabel(ends.to, labels);
    if (movement.transitDestination || mirror === ends.to) {
      return {
        label: "Change to expense",
        confirm: movement.transitDestination
          ? `Stop waiting for the credit to ${to} and count the debit from ${from} as spending?`
          : `Remove the credit to ${to} and count the debit from ${from} as spending? Existing fees stay recorded.`,
        success: "Changed to expense",
      };
    }
    if (mirror === ends.from) {
      return {
        label: "Change to income",
        confirm: `Remove the debit from ${from} and count the credit to ${to} as income? Existing fees stay recorded.`,
        success: "Changed to income",
      };
    }
  }
  return {
    label: "Split into separate entries",
    confirm:
      "Split this movement? Debits count as spending and credits as income. Existing fees stay recorded.",
    success: "Entries separated",
  };
}
