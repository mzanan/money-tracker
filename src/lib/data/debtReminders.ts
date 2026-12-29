import { eq, or } from "drizzle-orm";
import { ActionError } from "@/lib/actionError";
import {
  debt_reminders as links,
  ledger_debt_dues as dues,
  recurring_payments as reminders,
} from "@/lib/db/schema";
import type { UserScope } from "@/lib/db/scope";
import { fromMinor } from "@/lib/ledger/amounts";
import { computeNextDue, hasPendingInstallments } from "@/lib/reminders";
import type { DebtReminder, UnlinkReminder } from "@/lib/schemas/debt";

export async function debtLinks(scope: UserScope, debtId?: string) {
  if (!(await scope.hasDebtReminders())) return [];
  return scope.selectFrom(
    links,
    debtId ? eq(links.account_id, debtId) : undefined,
  );
}

export async function reminderLink(tx: UserScope, id: string) {
  if (!(await tx.hasDebtReminders())) return;
  const [link] = await tx.selectFrom(links, eq(links.reminder_id, id));
  return link;
}

export async function guardReminder(tx: UserScope, id: string) {
  if (await reminderLink(tx, id))
    throw new ActionError("Manage this installment through the linked debt");
}

export async function confirmLink(
  tx: UserScope,
  input: DebtReminder,
  installment: number,
) {
  const { debtId, reminderId, currency, on, amount } = input;
  if (!(await tx.hasDebtReminders()))
    throw new ActionError("Debt links are not available yet");
  const [existing] = await tx.selectFrom(
    links,
    or(eq(links.account_id, debtId), eq(links.reminder_id, reminderId)),
  );
  if (existing) {
    if (existing.account_id === debtId && existing.reminder_id === reminderId)
      return debtId;
    throw new ActionError("Debt or reminder already linked");
  }
  const [row] = await tx.selectFrom(reminders, eq(reminders.id, reminderId));
  if (
    !row ||
    !hasPendingInstallments(row) ||
    row.currency !== currency ||
    row.next_due_on !== on ||
    row.amount !== amount
  ) {
    throw new ActionError("Reminder changed, reload and retry");
  }
  await tx.insert(links, {
    account_id: debtId,
    reminder_id: reminderId,
    installment_minor: installment,
  });
  return debtId;
}

export async function unlinkReminder(scope: UserScope, input: UnlinkReminder) {
  return scope.atomic(async (tx) => {
    const link = await reminderLink(tx, input.reminderId);
    if (link?.account_id !== input.debtId || link.version !== input.linkVersion)
      throw new ActionError("Debt link changed, reload and retry");
    await tx.delete(links, eq(links.account_id, input.debtId));
    return input.debtId;
  });
}

export async function applyLinkedPayment(
  tx: UserScope,
  link: typeof links.$inferSelect,
  due: { on: string; minor: number; scheduled: number },
  amount: number,
  remaining: number | null,
  day: string,
  scale: number,
) {
  const where = eq(reminders.id, link.reminder_id);
  const [row] = await tx.selectFrom(reminders, where);
  if (
    !row ||
    !hasPendingInstallments(row) ||
    row.next_due_on !== due.on ||
    row.amount !== fromMinor(due.minor, scale)
  ) {
    throw new ActionError("Reminder changed, reload and retry");
  }
  if (amount < due.minor) {
    await tx.update(
      reminders,
      { amount: fromMinor(due.minor - amount, scale) },
      where,
    );
  } else {
    const paid = row.installments_paid + 1;
    const done =
      remaining === 0 ||
      (row.installments_total !== null && paid >= row.installments_total);
    const next = computeNextDue(due.on, row.frequency, row.interval_months);
    const minor = Math.min(
      link.installment_minor,
      remaining ?? link.installment_minor,
    );
    await tx.update(
      reminders,
      {
        active: !done,
        installments_paid: paid,
        last_paid_on: day,
        next_due_on: next,
        amount: fromMinor(done ? due.scheduled : minor, scale),
      },
      where,
    );
    if (done) {
      await tx.delete(links, eq(links.account_id, link.account_id));
      return;
    }
    await tx.insert(dues, {
      account_id: link.account_id,
      due_on: next,
      amount_minor: minor,
      origin: "manual",
    });
  }
  await tx.update(
    links,
    { version: crypto.randomUUID() },
    eq(links.account_id, link.account_id),
  );
}
