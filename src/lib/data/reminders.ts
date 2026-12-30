import { ActionError } from "@/lib/actionError";
import { guardReminder, reminderLink } from "./debtReminders";
import { asc, eq } from "drizzle-orm";

import { forUser, type UserScope } from "@/lib/db/scope";
import { getLedgerRecords } from "./ledgerWrites";
import { flowCandidateOf, isReminderExpense } from "@/lib/ledger/candidates";
import {
  debt_reminders,
  ledger_transactions,
  recurring_payments,
} from "@/lib/db/schema";
import { REMINDER_BELL_DAYS } from "@/lib/constants/reminders";
import { getUserSettings } from "@/lib/data/userSettings";
import {
  computeNextDue,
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
    .insert(recurring_payments, values)
    .returning({ id: recurring_payments.id });
  return inserted.id;
}

export async function updateReminderById(
  scope: UserScope,
  id: string,
  values: Partial<Omit<RecurringPaymentInsert, "user_id">>,
): Promise<void> {
  await scope.atomic(async (tx) => {
    await guardReminder(tx, id);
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
    next_due_on: computeNextDue(day, row.frequency, row.interval_months),
    installments_paid: paid,
    active: !completed,
  });
  return { completed, label: row.label };
}
