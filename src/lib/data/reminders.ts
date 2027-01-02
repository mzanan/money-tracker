import { dayOfMonth, monthBounds } from "@/lib/dates";
import { ActionError } from "@/lib/actionError";
import { guardReminder, reminderLink } from "./debtReminders";
import { flowCandidateOf, isReminderExpense } from "@/lib/ledger/candidates";
import { getLedgerRecords, snapshotRevision } from "./ledgerWrites";
import { paymentHistory, paymentState } from "./paymentHistory";
import { MANUAL_SOURCE } from "@/lib/constants/sources";
import { EXTERNAL_ID_PREFIX } from "@/lib/externalIds";
import { and, asc, eq } from "drizzle-orm";

import { forUser, type UserScope } from "@/lib/db/scope";
import {
  debt_reminders,
  ledger_revisions,
  ledger_transactions,
  ledger_external_ids,
  recurring_payments,
} from "@/lib/db/schema";
import { REMINDER_BELL_DAYS } from "@/lib/constants/reminders";
import { getUserSettings } from "@/lib/data/userSettings";
import {
  editedScheduledDay,
  nextSchedule,
  scheduledDay,
  dueSoon,
  hasPendingInstallments,
} from "@/lib/reminders";
import { userToday } from "@/lib/preferences.server";
import { requireUser } from "@/lib/session";
import type { RecurringPayment, RecurringPaymentInsert } from "@/types/db";

export interface RemindersData {
  reminders: RecurringPayment[];
  completedReminders: RecurringPayment[];
  today: string;
}

export async function getActiveReminders(
  userId: string,
): Promise<RecurringPayment[]> {
  const rows = await forUser(userId)
    .selectFrom(recurring_payments, eq(recurring_payments.active, true))
    .orderBy(asc(recurring_payments.next_due_on));
  return rows.filter(hasPendingInstallments);
}

export async function getBellReminders(
  userId: string,
  timezone: string | null | undefined,
) {
  const [reminders, today] = await Promise.all([
    getActiveReminders(userId),
    userToday(timezone),
  ]);
  return { rows: dueSoon(reminders, today, REMINDER_BELL_DAYS), today };
}

export async function getRemindersData(): Promise<RemindersData> {
  const user = await requireUser();

  const [rows, settings] = await Promise.all([
    forUser(user.id)
      .selectFrom(recurring_payments)
      .orderBy(asc(recurring_payments.next_due_on)),
    getUserSettings(user.id),
  ]);

  const reminders = rows.filter(hasPendingInstallments);
  const completedReminders = rows
    .filter((row) => !hasPendingInstallments(row))
    .sort((a, b) => (b.last_paid_on ?? "").localeCompare(a.last_paid_on ?? ""));

  return {
    reminders,
    completedReminders,
    today: await userToday(settings?.timezone),
  };
}

export async function getReminder(
  userId: string,
  id: string,
): Promise<RecurringPayment | undefined> {
  return getReminderIn(forUser(userId), id);
}

export function getReminderIn(scope: UserScope, id: string) {
  return scope
    .selectFrom(recurring_payments, eq(recurring_payments.id, id))
    .limit(1)
    .then((rows) => rows[0]);
}

export async function insertReminder(
  scope: UserScope,
  values: Omit<RecurringPaymentInsert, "user_id">,
): Promise<string> {
  const [inserted] = await scope
    .insert(recurring_payments, {
      ...values,
      scheduled_day:
        values.scheduled_day ??
        scheduledDay(values.next_due_on, values.frequency),
    })
    .returning({ id: recurring_payments.id });
  return inserted.id;
}

export async function updateReminderById(
  scope: UserScope,
  id: string,
  values: Partial<Omit<RecurringPaymentInsert, "user_id">>,
  expectedUpdatedAt?: string,
): Promise<void> {
  await scope.atomic(async (tx) => {
    await guardReminder(tx, id);
    if (expectedUpdatedAt !== undefined) {
      const current = await getReminderIn(tx, id);
      if (!current || current.updated_at !== expectedUpdatedAt)
        throw new ActionError(
          "This reminder has changed. Reopen it before editing.",
        );
      if (
        values.scheduled_day === undefined &&
        values.next_due_on &&
        values.frequency &&
        (current.next_due_on !== values.next_due_on ||
          current.frequency !== values.frequency)
      ) {
        values = {
          ...values,
          scheduled_day: editedScheduledDay(
            current,
            values.next_due_on,
            values.frequency,
            values.interval_months ?? null,
          ),
        };
      }
    }
    await tx.update(recurring_payments, values, eq(recurring_payments.id, id));
  });
}

export async function deleteReminderById(
  userId: string,
  id: string,
): Promise<void> {
  await forUser(userId).transaction(async (tx) => {
    await tx.delete(recurring_payments, eq(recurring_payments.id, id));
  });
}

export async function stopReminderById(scope: UserScope, id: string) {
  await scope.atomic(async (tx) => {
    if (await reminderLink(tx, id))
      await tx.delete(debt_reminders, eq(debt_reminders.reminder_id, id));
    await tx.update(
      recurring_payments,
      { active: false },
      eq(recurring_payments.id, id),
    );
  });
}

export async function reminderPaymentError(
  scope: UserScope,
  reminder: RecurringPayment,
) {
  if (!hasPendingInstallments(reminder))
    return "This reminder has no payments left.";
  const rows = await scope
    .select({ id: ledger_transactions.id })
    .from(
      ledger_transactions,
      eq(ledger_transactions.recurring_id, reminder.id),
    );
  if (!rows.length) return null;
  const records = await getLedgerRecords(
    scope,
    rows.map((row) => row.id),
  );
  if (
    rows.some((row) => {
      const record = records.get(row.id);
      return !record || !isReminderExpense(flowCandidateOf(record.movement));
    })
  )
    return "This transaction can’t pay a bill. Open Edit to stop this reminder, then create a new one.";
  return null;
}

export async function advanceReminder(
  tx: UserScope,
  expected: Pick<RecurringPayment, "id" | "updated_at" | "installments_paid">,
  day: string,
) {
  const row = await getReminderIn(tx, expected.id);
  if (
    !row?.active ||
    row.updated_at !== expected.updated_at ||
    row.installments_paid !== expected.installments_paid
  )
    throw new ActionError("Reminder changed, reload and retry");
  const error = await reminderPaymentError(tx, row);
  if (error) throw new ActionError(error);
  const paid = row.installments_paid + 1;
  const completed =
    row.installments_total != null && paid >= row.installments_total;
  await updateReminderById(tx, row.id, {
    last_paid_on: day,
    ...nextSchedule(row),
    installments_paid: paid,
    active: !completed,
  });
  return { completed, label: row.label, previous: row };
}

export async function attachPayment(
  tx: UserScope,
  transactionId: string,
  previous: RecurringPayment,
) {
  const current = await getReminderIn(tx, previous.id);
  if (!current) throw new ActionError("Reminder not found");
  const prior = await snapshotRevision(tx, transactionId, {
    payment: {
      reminderId: previous.id,
      before: paymentState(previous),
      after: paymentState(current),
    },
  });
  if (!prior || prior.transaction.recurring_id !== null)
    throw new ActionError("Choose an unlinked expense.");
  await tx.update(
    ledger_transactions,
    {
      recurring_id: previous.id,
      comment: prior.transaction.comment || previous.label,
    },
    eq(ledger_transactions.id, transactionId),
  );
}

export async function reversePayment(
  scope: UserScope,
  transactionId: string,
  revisionId: string,
) {
  await scope.atomic(async (tx) => {
    const { active } = await paymentHistory(tx, [transactionId]);
    if (!revisionId || active.get(transactionId) !== revisionId)
      throw new ActionError("Payment changed. Reload and try again.");
    const [revision] = await tx.selectFrom(
      ledger_revisions,
      eq(ledger_revisions.id, revisionId),
    );
    const event = revision?.snapshot.payment;
    if (!event) throw new ActionError("Payment history unavailable.");
    const row = await getReminderIn(tx, event.reminderId);
    if (!row) throw new ActionError("Reminder not found");
    const state = paymentState(row);
    const due = event.before.next_due_on;
    if (
      state.next_due_on === due &&
      state.scheduled_day === dayOfMonth(due) &&
      event.before.scheduled_day &&
      event.before.scheduled_day > state.scheduled_day &&
      due === monthBounds(due.slice(0, 7))[1]
    )
      state.scheduled_day = event.before.scheduled_day;
    if (row.installments_paid > event.after.installments_paid)
      throw new ActionError("Undo the most recent payment first.");
    if (
      (Object.keys(event.after) as (keyof typeof state)[]).some(
        (key) =>
          state[key] !== event.after[key] &&
          !(
            (key === "next_due_on" || key === "last_paid_on") &&
            state[key] === event.before[key]
          ),
      )
    )
      throw new ActionError(
        "The reminder schedule changed. Check it before undoing this payment.",
      );
    await updateReminderById(tx, row.id, {
      ...event.before,
      scheduled_day: event.before.scheduled_day ?? null,
    });
    await snapshotRevision(tx, transactionId, { undoPayment: revisionId });
    await tx.delete(
      ledger_external_ids,
      and(
        eq(ledger_external_ids.transaction_id, transactionId),
        eq(ledger_external_ids.origin, MANUAL_SOURCE),
        eq(
          ledger_external_ids.external_id,
          `${EXTERNAL_ID_PREFIX.reminder}${row.id}:${event.after.last_paid_on}`,
        ),
      ),
    );
    await tx.update(
      ledger_transactions,
      { recurring_id: null, comment: revision.snapshot.transaction.comment },
      eq(ledger_transactions.id, transactionId),
    );
  });
}
