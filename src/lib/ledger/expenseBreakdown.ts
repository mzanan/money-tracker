import type { Movement } from "@/types/ledger";

export type ExpenseItem = {
  id: string;
  date: string;
  label: string;
  amount: number;
  note: string;
};

type ExpenseGroup = {
  label: string | null;
  amount: number;
  items: ExpenseItem[];
};

export function expenseLabel(row: Movement) {
  const tag = row.tags.length === 1 && row.tags[0].trim();
  const name = row.note?.trim() ?? "";
  if (tag) return "#" + tag;
  return name.startsWith("#") ? "“" + name + "”" : name;
}

export function expenseName(label: string | null) {
  if (!label) return "No description";
  if (!label.startsWith("#"))
    return label.startsWith("“#") && label.endsWith("”")
      ? label.slice(1, -1)
      : label;
  const tag = label.replace(/^#+/, "").trim();
  return tag ? tag[0].toUpperCase() + tag.slice(1) : "No description";
}

export function expenseBreakdown(items: ExpenseItem[]) {
  const byLabel = new Map<string, ExpenseGroup>();
  let total = 0;
  for (const item of items) {
    const group = byLabel.get(item.label) ?? {
      label: item.label || null,
      amount: 0,
      items: [] as ExpenseItem[],
    };
    group.amount += item.amount;
    group.items.push(item);
    total += item.amount;
    byLabel.set(item.label, group);
  }
  const groups = [...byLabel.values()].sort((a, b) => b.amount - a.amount);
  const proportional =
    groups.length > 1 && groups.every((group) => group.amount > 0);
  return { groups, total, proportional };
}
