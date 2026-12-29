"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";

import { actionErrorMessage } from "@/lib/actionErrorMessage";
import type { ActionResult } from "@/lib/actions/transactions";
import {
  debtBalances,
  linkReminder,
  openDebt,
  payDebt,
  setNextDebtDue,
} from "@/lib/data/debts";
import { unlinkReminder } from "@/lib/data/debtReminders";
import { getScaleOf } from "@/lib/data/cryptoAssets";
import { getUserTimezone } from "@/lib/data/userSettings";
import { forUser, type UserScope } from "@/lib/db/scope";
import { userToday } from "@/lib/preferences.server";
import {
  debtPaymentSchema,
  debtReminderSchema,
  unlinkReminderSchema,
  openDebtSchema,
  nextDebtDueSchema,
} from "@/lib/schemas/debt";
import { getUser } from "@/lib/session";

async function save(
  day: string | null,
  write: (scope: UserScope) => Promise<string>,
): Promise<ActionResult<{ id: string }>> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  try {
    if (
      day &&
      day > (await userToday((await getUserTimezone(user.id))?.timezone))
    ) {
      return { ok: false, error: "Future entries are not allowed" };
    }
    const id = await write(forUser(user.id));
    revalidatePath("/", "layout");
    return { ok: true, data: { id } };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Couldn't save debt"),
    };
  }
}

export async function createDebt(input: z.input<typeof openDebtSchema>) {
  const parsed = openDebtSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Invalid debt" };
  return save(parsed.data.openedOn, (scope) => openDebt(scope, parsed.data));
}

export async function linkDebtReminder(
  input: z.input<typeof debtReminderSchema>,
) {
  const parsed = debtReminderSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Invalid debt reminder" };
  return save(null, (scope) => linkReminder(scope, parsed.data));
}

export async function unlinkDebtReminder(
  input: z.input<typeof unlinkReminderSchema>,
) {
  const parsed = unlinkReminderSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Invalid debt reminder" };
  return save(null, (scope) => unlinkReminder(scope, parsed.data));
}

export async function recordDebtPayment(
  input: z.input<typeof debtPaymentSchema>,
) {
  const parsed = debtPaymentSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Invalid debt payment" };
  return save(parsed.data.occurredOn, (scope) => payDebt(scope, parsed.data));
}

export async function registerNextDebtDue(
  input: z.input<typeof nextDebtDueSchema>,
) {
  const parsed = nextDebtDueSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false as const, error: "Invalid due date or amount" };
  return save(null, (scope) => setNextDebtDue(scope, parsed.data));
}

export async function listDebts(): Promise<
  ActionResult<Awaited<ReturnType<typeof debtBalances>>>
> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  try {
    await getScaleOf();
    return { ok: true, data: await forUser(user.id).snapshot(debtBalances) };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Couldn't load debts"),
    };
  }
}
