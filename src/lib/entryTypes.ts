export type EntryType = "expense" | "income" | "transfer" | "withdrawal";

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  expense: "Out",
  income: "In",
  transfer: "Transfer",
  withdrawal: "Withdrawal",
};

export const ENTRY_AMOUNT_LABELS: Record<EntryType, string> = {
  expense: "Amount spent",
  income: "Amount received",
  transfer: "Total debited",
  withdrawal: "Cash received",
};

export function availableEntryTypes(
  transfer: boolean,
  withdrawal: boolean,
): EntryType[] {
  return [
    "expense",
    "income",
    ...(transfer ? (["transfer"] as const) : []),
    ...(withdrawal ? (["withdrawal"] as const) : []),
  ];
}
