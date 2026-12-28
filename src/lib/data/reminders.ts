import { ActionError } from "@/lib/actionError";
import { guardReminder, reminderLink } from "./debtReminders";
import { asc, eq } from "drizzle-orm";

import { forUser, type UserScope } from "@/lib/db/scope";
import { debt_reminders, recurring_payments } from "@/lib/db/schema";
import { REMINDER_BELL_DAYS } from "@/lib/constants/reminders";
import { getUserSettings } from "@/lib/data/userSettings";
import { computeNextDue, dueSoon } from "@/lib/reminders";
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
  return forUser(userId)
    .selectFrom(recurring_payments, eq(recurring_payments.active, true))
    .orderBy(asc(recurring_payments.next_due_on));
}

export async function getDueSoonCount(
  userId: string,
  timezone: string | null | undefined,
): Promise<number> {
  const [reminders, today] = await Promise.all([
    getActiveReminders(userId),
    userToday(timezone),
  ]);
  return dueSoon(reminders, today, REMINDER_BELL_DAYS).length;
}

export async function getRemindersData(): Promise<RemindersData> {
  const user = await requireUser();

  const [rows, settings] = await Promise.all([
    forUser(user.id)
      .selectFrom(recurring_payments)
      .orderBy(asc(recurring_payments.next_due_on)),
    getUserSettings(user.id),
  ]);

  const reminders = rows.filter((row) => row.active);
  const completedReminders = rows
    .filter((row) => !row.active)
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
