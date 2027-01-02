"use server";

import { revalidatePath } from "next/cache";

import { reminderLink } from "@/lib/data/debtReminders";
import { ActionError } from "@/lib/actionError";
import { actionErrorMessage } from "@/lib/actionErrorMessage";
import { amountValidationError } from "@/lib/currency";
import { forUser, type UserScope } from "@/lib/db/scope";
import {
  deleteReminderById,
  getReminder,
  getReminderIn,
  reminderPaymentError,
  stopReminderById,
  advanceReminder,
  attachPayment,
  reversePayment,
  insertReminder,
  updateReminderById,
} from "@/lib/data/reminders";
import { getUserTimezone } from "@/lib/data/userSettings";
import {
  findCrossSourceCandidates,
  getFlowCandidatesBetween,
} from "@/lib/data/duplicates";
import {
  existingExternalIds,
  getLedgerRecord,
  postLedgerTransaction,
} from "@/lib/data/ledgerWrites";
import { getScaleOf } from "@/lib/data/cryptoAssets";
import { paymentDifference } from "@/lib/paymentReview";
import {
  canStartReminder,
  flowCandidateOf,
  isLinkableExpense,
} from "@/lib/ledger/candidates";
import { reminderExpenseDraft } from "@/lib/ledger/reminderDraft";
import type { RecurringPayment } from "@/types/db";
import type { FlowCandidate } from "@/types/ledger";
import { userToday } from "@/lib/preferences.server";
import { getRates } from "@/lib/rates";
import {
  computeNextDue,
  scheduledDay,
  normalizeInterval,
} from "@/lib/reminders";
import {
  createReminderSchema,
  updateReminderSchema,
  type CreateReminderInput,
  type UpdateReminderInput,
} from "@/lib/schemas/reminder";
import { getUser } from "@/lib/session";
import { isValidCalendarDate } from "@/lib/dates";

import type { ActionResult } from "./transactions";

const LINKED_ELSEWHERE_ERROR =
  "This transaction is already linked to another reminder";

function calculatedDay(input: CreateReminderInput) {
  const { frequency, lastPaidOn, nextDueOn, intervalMonths } = input;
  if (!input.fromLastPaid || !lastPaidOn) return undefined;
  if (computeNextDue(lastPaidOn, frequency, intervalMonths) !== nextDueOn)
    throw new ActionError("Recheck the next due date");
  return scheduledDay(lastPaidOn, frequency);
}

function reminderAmountError(
  amount: number | null | undefined,
  currency: string | null | undefined,
): string | null {
  if (amount == null || !currency) return null;
  return amountValidationError(amount, currency);
}

async function unlinkedExpense(scope: UserScope, id: string) {
  const record = await getLedgerRecord(scope, id);
  if (!record) throw new ActionError("Transaction not found");
  if (record.draft.recurringId != null)
    throw new ActionError(LINKED_ELSEWHERE_ERROR);
  if (!canStartReminder(record.movement))
    throw new ActionError("Only unlinked expenses can be used for reminders");
  return record.draft;
}

export async function createReminder(
  input: CreateReminderInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createReminderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid data",
    };
  }

  const amountError = reminderAmountError(
    parsed.data.amount,
    parsed.data.currency,
  );
  if (amountError) return { ok: false, error: amountError };

  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const d = parsed.data;
  const linkId = d.linkTransactionId ?? null;
  const scope = forUser(user.id);
  try {
    const id = await scope.transaction(async (txScope) => {
      const reminderId = await insertReminder(txScope, {
        label: d.label,
        amount: d.amount ?? null,
        currency: d.currency?.trim() || null,
        frequency: d.frequency,
        interval_months: normalizeInterval(d.frequency, d.intervalMonths),
        installments_total: d.installmentsTotal ?? null,
        installments_paid: linkId ? 1 : 0,
        active: !linkId || d.installmentsTotal !== 1,
        last_paid_on: d.lastPaidOn ?? null,
        next_due_on: d.nextDueOn,
        scheduled_day: calculatedDay(d),
        source: d.source?.trim() || null,
        note: d.note?.trim() || null,
      });
      if (linkId) {
        const draft = await unlinkedExpense(txScope, linkId);
        await postLedgerTransaction(
          txScope,
          { ...draft, recurringId: reminderId },
          { replaceId: linkId, expected: draft },
        );
      }
      return reminderId;
    });
    revalidatePath("/", "layout");
    return { ok: true, data: { id } };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Save failed"),
    };
  }
}

export async function getLinkedReminder(
  id: string,
): Promise<ActionResult<RecurringPayment>> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const reminder = await getReminder(user.id, id);
  if (!reminder) return { ok: false, error: "Reminder not found" };
  return { ok: true, data: reminder };
}

export async function updateReminder(
  input: UpdateReminderInput,
): Promise<ActionResult> {
  const parsed = updateReminderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid data",
    };
  }

  const amountError = reminderAmountError(
    parsed.data.amount,
    parsed.data.currency,
  );
  if (amountError) return { ok: false, error: amountError };

  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const scope = forUser(user.id);
  const d = parsed.data;
  try {
    await updateReminderById(
      scope,
      d.id,
      {
        label: d.label,
        amount: d.amount ?? null,
        currency: d.currency?.trim() || null,
        frequency: d.frequency,
        interval_months: normalizeInterval(d.frequency, d.intervalMonths),
        installments_total: d.installmentsTotal ?? null,
        last_paid_on: d.lastPaidOn ?? null,
        next_due_on: d.nextDueOn,
        scheduled_day: calculatedDay(d),
        note: d.note?.trim() || null,
      },
      d.expectedUpdatedAt,
    );
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Update failed"),
    };
  }
}

export interface ReminderPaymentCandidate {
  id: string;
  source: string;
  occurredOn: string;
  amount: number;
  currency: string;
  note: string | null;
}

function toCandidate(candidate: FlowCandidate): ReminderPaymentCandidate {
  return {
    id: candidate.id,
    source: candidate.source,
    occurredOn: candidate.occurredOn,
    amount: candidate.amount,
    currency: candidate.currency,
    note: candidate.note,
  };
}

export interface ReminderPayOptions {
  debtPayment?: {
    debtId: string;
    linkVersion: string;
    amount: number;
    currency: string;
    on: string;
  };
  suggested: ReminderPaymentCandidate[];
  recent: ReminderPaymentCandidate[];
}

export async function getReminderPayOptions(
  id: string,
  day: string,
): Promise<ActionResult<ReminderPayOptions>> {
  if (!isValidCalendarDate(day)) return { ok: false, error: "Invalid date" };

  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const { reminder, link, error } = await forUser(user.id).snapshot(
    async (tx) => {
      const reminder = await getReminderIn(tx, id);
      const link = await reminderLink(tx, id);
      const error =
        reminder?.active && !link
          ? await reminderPaymentError(tx, reminder)
          : null;
      return { reminder, link, error };
    },
  );
  if (error) return { ok: false, error };
  if (!reminder?.active) return { ok: false, error: "Reminder not found" };
  if (link) {
    if (!reminder.amount || !reminder.currency)
      return { ok: false, error: "Invalid installment" };
    return {
      ok: true,
      data: {
        debtPayment: {
          debtId: link.account_id,
          linkVersion: link.version,
          amount: reminder.amount,
          currency: reminder.currency,
          on: reminder.next_due_on,
        },
        suggested: [],
        recent: [],
      },
    };
  }

  const recentRows = (await getFlowCandidatesBetween(user.id, day, day))
    .filter(isLinkableExpense)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  let suggested: ReminderPaymentCandidate[] = [];
  if (reminder.amount != null && reminder.currency) {
    const rates = await getRates()
      .then((r) => r.rates)
      .catch(() => null);
    const [result] = await findCrossSourceCandidates(
      [
        {
          userId: user.id,
          occurredOn: day,
          amount: reminder.amount,
          currency: reminder.currency,
          kind: "expense",
        },
      ],
      rates,
    );
    suggested = result.matches.filter(isLinkableExpense).map(toCandidate);
  }

  const suggestedIds = new Set(suggested.map((s) => s.id));
  const recent = recentRows
    .filter((tx) => !suggestedIds.has(tx.id))
    .map(toCandidate);

  return { ok: true, data: { suggested, recent } };
}

export async function markReminderPaid(
  id: string,
  paidOn?: string,
  options?: {
    linkTransactionId?: string;
    skipExpense?: boolean;
    expected?: Pick<RecurringPayment, "updated_at" | "installments_paid">;
    candidate?: ReminderPaymentCandidate;
    confirmed?: boolean;
  },
): Promise<
  ActionResult<{ expenseAdded: boolean; linked: boolean; completed: boolean }>
> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const scope = forUser(user.id);
  const reminder = await getReminder(scope.userId, id);
  if (!reminder) return { ok: false, error: "Reminder not found" };

  const expected = options?.expected;
  if (
    expected &&
    (expected.updated_at !== reminder.updated_at ||
      expected.installments_paid !== reminder.installments_paid)
  )
    return {
      ok: false,
      error: "This reminder has changed. Reopen it before paying.",
    };
  const settings = await getUserTimezone(scope.userId);

  const day =
    paidOn && isValidCalendarDate(paidOn)
      ? paidOn
      : await userToday(settings?.timezone);

  try {
    const linkId = options?.linkTransactionId;
    if (linkId !== undefined && (!linkId || options?.skipExpense))
      throw new ActionError("Choose an unlinked expense.");
    let completed = false;
    let expenseAdded = false;
    const expenseDraft =
      linkId || options?.skipExpense
        ? null
        : reminderExpenseDraft(reminder, day, await getScaleOf());
    await scope.transaction(async (tx) => {
      let transactionId = linkId;
      let paymentDay = day;
      if (linkId) {
        const record = await getLedgerRecord(tx, linkId);
        const candidate = record && flowCandidateOf(record.movement);
        if (!candidate || !isLinkableExpense(candidate))
          throw new ActionError("Choose an unlinked expense.");
        const reviewed = options?.candidate;
        if (
          !expected ||
          (reviewed &&
            (reviewed.id !== candidate.id ||
              reviewed.amount !== candidate.amount ||
              reviewed.currency !== candidate.currency ||
              reviewed.occurredOn !== candidate.occurredOn ||
              reviewed.source !== candidate.source ||
              reviewed.note !== candidate.note))
        )
          throw new ActionError("This payment changed. Review it again.");
        if (
          paymentDifference(reminder, day, candidate) &&
          (!reviewed || options?.confirmed !== true)
        )
          throw new ActionError(
            "Confirm the different amount, currency or payment date first.",
          );
        paymentDay = candidate.occurredOn;
      }
      const advanced = await advanceReminder(tx, reminder, paymentDay);
      completed = advanced.completed;
      if (expenseDraft) {
        const [ref] = expenseDraft.externalRefs;
        const taken = await existingExternalIds(tx, ref.origin, [
          ref.externalId,
        ]);
        if (taken.size)
          throw new ActionError("This payment is already recorded.");
        transactionId = await postLedgerTransaction(tx, {
          ...expenseDraft,
          recurringId: null,
        });
        expenseAdded = true;
      }
      if (transactionId)
        await attachPayment(tx, transactionId, advanced.previous);
    });
    revalidatePath("/", "layout");
    return {
      ok: true,
      data: { expenseAdded, linked: Boolean(linkId), completed },
    };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Update failed"),
    };
  }
}

export async function stopReminder(id: string): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  const scope = forUser(user.id);
  try {
    await stopReminderById(scope, id);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Stop failed"),
    };
  }
}

export async function deleteReminder(id: string): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };

  try {
    await deleteReminderById(user.id, id);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Delete failed"),
    };
  }
}

export async function undoReminderPayment(
  transactionId: string,
  revisionId: string,
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  if (!transactionId || !revisionId)
    return { ok: false, error: "Missing payment" };
  try {
    await reversePayment(forUser(user.id), transactionId, revisionId);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Could not undo payment"),
    };
  }
}
