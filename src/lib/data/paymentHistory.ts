import { and, eq, sql } from "drizzle-orm";
import { ActionError } from "@/lib/actionError";
import {
  ledger_revisions as revisions,
  ledger_transactions as transactions,
} from "@/lib/db/schema";
import type { UserScope } from "@/lib/db/scope";
import type { Movement } from "@/types/ledger";
import type { RecurringPayment, PaymentState } from "@/types/db";

export function paymentState(
  row: RecurringPayment & { scheduled_day?: number | null },
): PaymentState {
  const { installments_paid, last_paid_on, next_due_on, active } = row;
  return {
    installments_paid,
    last_paid_on,
    next_due_on,
    active,
    ...(row.scheduled_day === undefined
      ? {}
      : { scheduled_day: row.scheduled_day }),
  };
}

export async function paymentHistory(scope: UserScope, ids: string[]) {
  const active = new Map<string, string>();
  const reversed = new Map<string, string[]>();
  const result = { active, reversed };
  if (!ids.length) return result;
  const events = await scope
    .select({
      id: revisions.id,
      transactionId: revisions.transaction_id,
      payment: sql<
        string | null
      >`${revisions.snapshot}->'payment'->>'reminderId'`,
      undone: sql<string | null>`${revisions.snapshot}->>'undoPayment'`,
      reminder: transactions.recurring_id,
    })
    .from(
      revisions,
      and(
        sql`${revisions.transaction_id} = any(${sql.param(ids)}::text[])`,
        sql`(${revisions.snapshot} ? 'payment' or ${revisions.snapshot} ? 'undoPayment')`,
      ),
    )
    .innerJoin(transactions, eq(transactions.id, revisions.transaction_id));
  const undone = new Set(events.map((e) => e.undone));
  for (const e of events) {
    if (!e.payment) continue;
    if (undone.has(e.id)) {
      const ids = reversed.get(e.transactionId) ?? [];
      if (!ids.includes(e.payment)) ids.push(e.payment);
      reversed.set(e.transactionId, ids);
    } else if (e.reminder === e.payment) {
      active.set(e.transactionId, e.id);
    }
  }
  return result;
}

export async function withPaymentHistory(
  scope: UserScope,
  movements: Movement[],
) {
  const { active, reversed } = await paymentHistory(
    scope,
    movements.map((m) => m.id),
  );
  if (!active.size && !reversed.size) return movements;
  return movements.map((m) => {
    const paymentRevisionId = active.get(m.id);
    const undoneReminderIds = reversed.get(m.id);
    if (paymentRevisionId) return { ...m, paymentRevisionId };
    if (undoneReminderIds) return { ...m, undoneReminderIds };
    return m;
  });
}

export async function protectPayments(scope: UserScope, ids: string[]) {
  if ((await paymentHistory(scope, ids)).active.size)
    throw new ActionError(
      "Undo the payment from the expense menu before changing or deleting it.",
    );
}
