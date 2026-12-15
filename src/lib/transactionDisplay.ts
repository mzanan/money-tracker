import {
  resolveSourceLabel,
  type AccountLabels,
} from "@/lib/constants/sources";
import { heldAccountSummary, type HeldAccounts } from "@/lib/accountPurpose";
import { formatMoney } from "@/lib/currency";
import { frequencyLabel } from "@/lib/reminders";
import { formatDateShort, formatMonthShort } from "@/lib/dates";
import { assetLines, sourcesOf } from "@/lib/ledger/movements";
import type { HeldItem } from "@/lib/ledger/scope";
import type { RecurringFrequency } from "@/types/db";
import type { CrossCurrencyFlow, Movement } from "@/types/ledger";

export const ESTIMATE_PREFIX = "≈\u00a0";

export function rowAmountTexts({
  amount,
  currency,
  baseAmount,
  baseCurrency,
  accountFirst,
}: {
  amount: number;
  currency: string;
  baseAmount: number | null;
  baseCurrency: string;
  accountFirst: boolean;
}): { primary: string; secondary: string | null } {
  const original = formatMoney(amount, currency);
  if (baseAmount === null) return { primary: original, secondary: null };
  const base = formatMoney(baseAmount, baseCurrency);
  if (currency === baseCurrency) return { primary: base, secondary: null };
  return accountFirst
    ? { primary: original, secondary: `${ESTIMATE_PREFIX}${base}` }
    : { primary: base, secondary: original };
}

export function crossCurrencyTexts(flow: CrossCurrencyFlow): {
  primary: string;
  secondary: string;
} {
  return {
    primary: formatMoney(flow.spent.amount, flow.spent.currency),
    secondary: formatMoney(flow.charged.amount, flow.charged.currency),
  };
}

export function exchangeText(sides: {
  sent: { amount: number; currency: string };
  received: { amount: number; currency: string };
}): string {
  return `${formatMoney(Math.abs(sides.sent.amount), sides.sent.currency)} → ${formatMoney(sides.received.amount, sides.received.currency)}`;
}

export function transferLabel(
  ends: { from: string; to: string },
  labels: AccountLabels,
  direction?: "sent" | "received",
): string {
  const route = `${resolveSourceLabel(ends.from, labels)} → ${resolveSourceLabel(ends.to, labels)}`;
  return direction ? `${route} (${direction})` : route;
}

export function transitBannerTitle(count: number): string {
  return count === 1
    ? "1 transfer in transit"
    : `${count} transfers in transit`;
}

export type RowBadgeKind = "opening" | "withdrawal" | "transit" | "transfer";

const ROW_BADGE_LABELS: Record<RowBadgeKind, string> = {
  opening: "Opening balance",
  withdrawal: "Withdrawal",
  transit: "In transit",
  transfer: "Transfer",
};

export function rowBadgeKind(flags: {
  isOpening: boolean;
  isWithdrawal: boolean;
  inTransit: boolean;
  isTransfer: boolean;
}): RowBadgeKind | null {
  if (flags.isOpening) return "opening";
  if (flags.isWithdrawal) return "withdrawal";
  if (flags.inTransit) return "transit";
  return flags.isTransfer ? "transfer" : null;
}

export function rowBadgeLabel(kind: RowBadgeKind): string {
  return ROW_BADGE_LABELS[kind];
}

export function pendingHint(amount: number, currency: string): string | null {
  return amount > 0 ? `+${formatMoney(amount, currency)} pending` : null;
}

export function heldHint(
  amount: number,
  currency: string,
  accountNames: ReadonlyArray<string>,
): string | null {
  if (accountNames.length === 0) return null;
  return `${formatMoney(amount, currency)} on hold · ${accountNames.join(", ")}`;
}

export interface HeldRow {
  source: string;
  label: string;
  meta: string | null;
  amount: string;
  currencies: string[];
}

export function heldRows(
  items: ReadonlyArray<HeldItem>,
  held: HeldAccounts,
  labels: AccountLabels,
): HeldRow[] {
  return items.map((item) => {
    const account = held[item.source];
    return {
      source: item.source,
      label: resolveSourceLabel(item.source, labels),
      meta: account ? heldAccountSummary(account) : null,
      amount: item.balances
        .map((money) => formatMoney(money.amount, money.currency))
        .join(" · "),
      currencies: item.balances.map((money) => money.currency),
    };
  });
}

export interface HeldHistoryRow {
  id: string;
  date: string;
  label: string;
  amount: string;
  positive: boolean;
}

export function heldHistory(
  movements: ReadonlyArray<Movement>,
  source: string,
  labels: AccountLabels,
): HeldHistoryRow[] {
  return movements.flatMap((movement) => {
    const lines = assetLines(movement, source);
    if (lines.length === 0) return [];
    const currency = lines[0].currency;
    const amount = lines
      .filter((line) => line.currency === currency)
      .reduce((total, line) => total + line.amount, 0);
    const other = sourcesOf(movement).find((key) => key !== source);
    return [
      {
        id: movement.id,
        date: formatDateShort(movement.occurredOn),
        label:
          movement.note?.trim() || resolveSourceLabel(other ?? source, labels),
        amount: formatMoney(amount, currency, { signed: true }),
        positive: amount >= 0,
      },
    ];
  });
}

export function transitBannerDetail(amountText: string, route: string): string {
  return `${amountText} · ${route}`;
}

export function transferToast(
  amount: number,
  currency: string,
  inTransit: boolean,
): string {
  return `${inTransit ? "In transit" : "Transfer"} · ${formatMoney(amount, currency)}`;
}

export function entryToast({
  kind,
  amount,
  fee,
  currency,
  repeat,
}: {
  kind: "income" | "expense";
  amount: number;
  fee?: number;
  currency: string;
  repeat?: {
    frequency: RecurringFrequency;
    intervalMonths?: number | null;
  } | null;
}): string {
  const parts = [
    `${kind === "income" ? "Income" : "Expense"} · ${formatMoney(amount, currency)}`,
  ];
  if (fee) parts.push(`fee ${formatMoney(fee, currency)}`);
  if (repeat) {
    parts.push(
      `repeats ${frequencyLabel(repeat.frequency, repeat.intervalMonths).toLowerCase()}`,
    );
  }
  return parts.join(" · ");
}

export function deleteConfirmText({
  label,
  amountText,
  occurredOn,
}: {
  label: string;
  amountText: string;
  occurredOn: string;
}): string {
  return `Delete ${label} · ${amountText} · ${formatDateShort(occurredOn)}?`;
}

export function withdrawalToast(amount: number, currency: string): string {
  return `Withdrawal · ${formatMoney(amount, currency)}`;
}

export interface RowChipItem {
  key: string;
  kind: "badge" | "tag";
  label: string;
}

export function rowChipItems({
  badgeLabel,
  carriedFrom,
  movedTo,
  tags,
}: {
  badgeLabel: string | null;
  carriedFrom: string | null;
  movedTo: string | null;
  tags: string[];
}): RowChipItem[] {
  const badges: RowChipItem[] = [
    badgeLabel && { key: "kind", kind: "badge", label: badgeLabel },
    carriedFrom && {
      key: "from",
      kind: "badge",
      label: `From ${formatMonthShort(carriedFrom)}`,
    },
    movedTo && {
      key: "to",
      kind: "badge",
      label: `Moved to ${formatMonthShort(movedTo)}`,
    },
  ].filter((chip): chip is RowChipItem => Boolean(chip));
  return [
    ...badges,
    ...tags.map(
      (tag): RowChipItem => ({ key: `tag-${tag}`, kind: "tag", label: tag }),
    ),
  ];
}
