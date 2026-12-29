import { hasPendingInstallments } from "@/lib/reminders";
import { roundToScale } from "@/lib/currency";
import type { RecurringPayment } from "@/types/db";
import type { debtSummary } from "./debts";

export type DashboardDebt = ReturnType<typeof debtSummary> & {
  reminderId?: string;
  linkVersion?: string;
  installmentAmount?: number;
};

export function debtPaymentPreview(debt: DashboardDebt, paid: number) {
  const { balance, currency } = debt;
  const exceeds = balance !== null && paid > balance;
  const remaining =
    balance === null || exceeds || !(paid > 0)
      ? null
      : roundToScale(balance - paid, currency);
  return { exceeds, remaining };
}

export function summarizeDebts(debts: DashboardDebt[]) {
  const active = debts.filter((debt) => debt.balance !== 0);
  const totals = new Map<string, number>();
  let unknown = false;
  let next: DashboardDebt | undefined;
  for (const debt of active) {
    if (debt.balance === null) unknown = true;
    else
      totals.set(
        debt.currency,
        (totals.get(debt.currency) ?? 0) + debt.balance,
      );
    if (debt.nextDue && (!next?.nextDue || debt.nextDue.on < next.nextDue.on))
      next = debt;
  }
  return { active, next, totals: unknown ? null : Array.from(totals) };
}

export const pairKey = (debtId: string, reminderId: string) =>
  debtId + ":" + reminderId;

export type Match = Pick<RecurringPayment, "id" | "label"> & {
  pair: string;
  separate: boolean;
};

export function matchingReminders(
  debts: DashboardDebt[],
  reminders: RecurringPayment[],
  separate: Set<string>,
) {
  const linked = new Set(debts.map((d) => d.reminderId));
  const matches = new Map<string, Match[]>();
  for (const debt of debts) {
    const due = debt.nextDue;
    if (debt.reminderId || due?.amount == null) continue;
    const rows = reminders.filter(
      (r) =>
        hasPendingInstallments(r) &&
        !linked.has(r.id) &&
        r.currency === debt.currency &&
        r.amount === due.amount &&
        r.next_due_on === due.on,
    );
    if (rows.length)
      matches.set(
        debt.id,
        rows.map(({ id, label }) => {
          const pair = pairKey(debt.id, id);
          return { id, label, pair, separate: separate.has(pair) };
        }),
      );
  }
  return matches;
}
