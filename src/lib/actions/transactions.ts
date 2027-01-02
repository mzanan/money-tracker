"use server";

import { revalidatePath } from "next/cache";

import { actionErrorMessage } from "@/lib/actionErrorMessage";
import { trackActivation } from "@/lib/activation";
import { amountValidationError, feeAmountError } from "@/lib/currency";
import { forUser } from "@/lib/db/scope";
import {
  createTransactionSchema,
  updateTransactionSchema,
  type CreateTransactionInput,
  type UpdateTransactionInput,
} from "@/lib/schemas/transaction";
import {
  deleteLedgerTransactions,
  getLedgerRecord,
  getLedgerRecords,
  postLedgerTransaction,
} from "@/lib/data/ledgerWrites";
import { saveManualSubmission } from "@/lib/data/manualSubmission";
import { getScaleOf } from "@/lib/data/cryptoAssets";
import { reminderLink } from "@/lib/data/debtReminders";
import {
  advanceReminder,
  attachPayment,
  insertReminder,
  updateReminderById,
} from "@/lib/data/reminders";
import {
  computeNextDue,
  scheduledDay,
  normalizeInterval,
  renamedReminderLabel,
} from "@/lib/reminders";
import { getUser } from "@/lib/session";
import {
  MANUAL_SOURCE,
  kindOfSource,
  normalizeSource,
} from "@/lib/constants/sources";

import { BUDGET_MONTH_LOCK_ERROR } from "@/lib/budgetMonth";
import { feeLines, flowLines } from "@/lib/ledger/builders";
import {
  hasSyncedRef,
  isSyncedMovement,
  isTransferMovement,
  isWithdrawalMovement,
  legDate,
  matchesPrincipalFlow,
  timeEditLocked,
  withFlow,
  withLegDate,
  withSource,
} from "@/lib/ledger/edits";
import {
  isOpeningMovement,
  primaryAssetLine,
  crossCurrencyFlow,
  simpleFlow,
} from "@/lib/ledger/movements";
import { OPENING_LOCK_ERROR } from "@/lib/externalIds";
import { occurredAtOrNow } from "@/lib/ledger/posting";
import { normalizeTags } from "@/lib/transactions";

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

export async function createTransaction(
  input: CreateTransactionInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createTransactionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid data",
    };
  }

  const amountError = amountValidationError(
    parsed.data.amount,
    parsed.data.currency,
  );
  if (amountError) {
    return { ok: false, error: amountError };
  }

  if (parsed.data.repeat && parsed.data.kind !== "expense") {
    return { ok: false, error: "Only expenses can repeat as a reminder" };
  }

  const fee = parsed.data.fee;
  if (fee !== undefined) {
    const feeError = feeAmountError(
      fee,
      parsed.data.currency,
      parsed.data.kind === "income" ? parsed.data.amount : undefined,
    );
    if (feeError) return { ok: false, error: feeError };
  }

  let source = MANUAL_SOURCE;
  if (parsed.data.source) {
    const normalized = normalizeSource(parsed.data.source);
    if (!normalized || kindOfSource(normalized) === "api") {
      return { ok: false, error: "Invalid source" };
    }
    source = normalized;
  }

  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const scope = forUser(user.id);

  try {
    const scaleOf = await getScaleOf();
    const { occurredOn, currency } = parsed.data;
    const lines = [
      ...flowLines({
        kind: parsed.data.kind,
        source,
        money: { amount: parsed.data.amount, currency },
        occurredOn,
        scaleOf,
      }),
      ...(fee === undefined
        ? []
        : feeLines(source, { amount: fee, currency }, occurredOn, scaleOf)),
    ];
    const { repeat, reminderPayment } = parsed.data;
    if (reminderPayment && (repeat || parsed.data.kind !== "expense"))
      return { ok: false, error: "Invalid reminder payment" };
    const { id, firstEntry, replayed } = await saveManualSubmission(
      scope,
      parsed.data,
      async (txScope) => {
        const advanced = reminderPayment
          ? await advanceReminder(txScope, reminderPayment, occurredOn)
          : null;
        const recurringId = repeat
          ? await insertReminder(txScope, {
              label: repeat.label,
              amount: parsed.data.amount,
              currency,
              frequency: repeat.frequency,
              interval_months: normalizeInterval(
                repeat.frequency,
                repeat.intervalMonths,
              ),
              last_paid_on: occurredOn,
              scheduled_day: scheduledDay(occurredOn, repeat.frequency),
              next_due_on: computeNextDue(
                occurredOn,
                repeat.frequency,
                repeat.intervalMonths,
              ),
              installments_paid: 1,
              source,
            })
          : null;
        const saved = await postLedgerTransaction(txScope, {
          occurredOn,
          occurredAt: occurredAtOrNow(parsed.data.occurredAt),
          note: parsed.data.note?.trim() || null,
          comment: null,
          tags: normalizeTags(parsed.data.tags),
          recurringId,
          isFixed: null,
          budgetMonth: null,
          lines,
          externalRefs: [],
        });
        if (advanced) await attachPayment(txScope, saved, advanced.previous);
        return saved;
      },
    );
    if (firstEntry && !replayed) await trackActivation(user.id);
    revalidatePath("/", "layout");
    return { ok: true, data: { id } };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Insert failed"),
    };
  }
}

export async function updateTransaction(
  input: UpdateTransactionInput,
): Promise<ActionResult> {
  const parsed = updateTransactionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid data",
    };
  }

  const requested = parsed.data.flow;
  const amountError =
    requested && amountValidationError(requested.amount, requested.currency);
  if (amountError) {
    return { ok: false, error: amountError };
  }

  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const scope = forUser(user.id);

  try {
    const record = await getLedgerRecord(scope, parsed.data.id);
    if (!record) return { ok: false, error: "Transaction not found" };
    const { movement, draft } = record;
    const flow = simpleFlow(movement);
    const amountFieldsChanged =
      requested !== undefined &&
      !matchesPrincipalFlow(movement, requested, await getScaleOf());
    if (isTransferMovement(movement) && amountFieldsChanged) {
      return {
        ok: false,
        error: "Undo the transfer before editing amount, currency, or kind",
      };
    }
    if (isWithdrawalMovement(movement) && amountFieldsChanged) {
      return {
        ok: false,
        error: "Amount, currency and kind aren't editable on a withdrawal",
      };
    }
    if (isSyncedMovement(movement) && amountFieldsChanged) {
      return {
        ok: false,
        error:
          "Amount, currency and kind are synced automatically, not editable",
      };
    }
    if (crossCurrencyFlow(movement) && amountFieldsChanged) {
      return {
        ok: false,
        error:
          "Amount, currency and kind aren't editable on a converted card spend",
      };
    }
    if (!flow && amountFieldsChanged) {
      return {
        ok: false,
        error: "Amount, currency and kind aren't editable on this movement",
      };
    }
    const requestedAt = parsed.data.occurredAt;
    const timeChanged =
      requestedAt !== undefined && requestedAt !== draft.occurredAt;
    if (timeChanged && timeEditLocked(movement)) {
      return {
        ok: false,
        error: isSyncedMovement(movement)
          ? "Time is synced automatically, not editable"
          : "Time isn't editable on a movement spanning several days",
      };
    }
    const legSource = parsed.data.source
      ? (normalizeSource(parsed.data.source) ?? undefined)
      : undefined;
    const dateChanged = legDate(draft, legSource) !== parsed.data.occurredOn;
    if (draft.budgetMonth && dateChanged) {
      return { ok: false, error: BUDGET_MONTH_LOCK_ERROR };
    }

    const details = {
      ...draft,
      occurredAt: requestedAt ?? draft.occurredAt,
      tags: normalizeTags(parsed.data.tags),
      note: parsed.data.note?.trim() || null,
    };
    const next =
      flow && requested && amountFieldsChanged
        ? withFlow(
            details,
            {
              kind: requested.kind,
              source: flow.source,
              money: {
                amount: requested.amount,
                currency: requested.currency,
              },
              occurredOn: parsed.data.occurredOn,
            },
            await getScaleOf(),
          )
        : dateChanged
          ? withLegDate(details, legSource, parsed.data.occurredOn)
          : details;
    const reminderLabel = draft.recurringId
      ? renamedReminderLabel(draft.note, details.note)
      : null;
    await scope.transaction(async (txScope) => {
      await postLedgerTransaction(txScope, next, {
        replaceId: movement.id,
        expected: draft,
      });
      if (
        draft.recurringId &&
        reminderLabel &&
        !(await reminderLink(txScope, draft.recurringId))
      ) {
        await updateReminderById(txScope, draft.recurringId, {
          label: reminderLabel,
        });
      }
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Update failed"),
    };
  }
}

export async function updateTransactionSource(
  id: string,
  source: string,
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const scope = forUser(user.id);

  const normalized = normalizeSource(source);
  if (!normalized) return { ok: false, error: "Invalid account name" };
  if (kindOfSource(normalized) === "api") {
    return { ok: false, error: "Can't move into a synced account" };
  }

  try {
    const record = await getLedgerRecord(scope, id);
    if (!record) return { ok: false, error: "Transaction not found" };
    const { movement, draft } = record;
    if (hasSyncedRef(movement)) {
      return { ok: false, error: "Synced transactions can't change account" };
    }
    if (isTransferMovement(movement)) {
      return { ok: false, error: "Undo the transfer before changing account" };
    }
    if (isOpeningMovement(movement)) {
      return { ok: false, error: OPENING_LOCK_ERROR };
    }
    const current = primaryAssetLine(movement)?.key;
    if (!current) return { ok: false, error: "Transaction not found" };
    if (normalized === current) {
      return { ok: false, error: "Pick a different account" };
    }
    await postLedgerTransaction(scope, withSource(draft, current, normalized), {
      replaceId: movement.id,
      expected: draft,
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Update failed"),
    };
  }
}

export async function setTransactionFixed(
  id: string,
  isFixed: boolean | null,
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const scope = forUser(user.id);
  if (isFixed !== null && typeof isFixed !== "boolean") {
    return { ok: false, error: "Invalid data" };
  }

  try {
    const record = await getLedgerRecord(scope, id);
    if (!record) return { ok: false, error: "Transaction not found" };
    await postLedgerTransaction(
      scope,
      { ...record.draft, isFixed },
      { replaceId: record.movement.id, expected: record.draft },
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

export async function mergeTransactions(
  keepId: string,
  removeId: string,
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const scope = forUser(user.id);
  if (keepId === removeId) {
    return { ok: false, error: "Pick two different transactions" };
  }

  try {
    const records = await getLedgerRecords(scope, [keepId, removeId]);
    const keep = records.get(keepId);
    const removed = records.get(removeId);
    if (!keep || !removed) return { ok: false, error: "Transaction not found" };
    if (
      isTransferMovement(keep.movement) ||
      isTransferMovement(removed.movement)
    ) {
      return {
        ok: false,
        error: "Undo the transfer before merging this transaction",
      };
    }
    if (
      isOpeningMovement(keep.movement) ||
      isOpeningMovement(removed.movement)
    ) {
      return { ok: false, error: OPENING_LOCK_ERROR };
    }
    if (keep.draft.budgetMonth || removed.draft.budgetMonth) {
      return { ok: false, error: BUDGET_MONTH_LOCK_ERROR };
    }

    const preferRemovedDetails =
      isSyncedMovement(keep.movement) && !isSyncedMovement(removed.movement);
    const note =
      removed.draft.note && (preferRemovedDetails || !keep.draft.note)
        ? removed.draft.note
        : keep.draft.note;
    const tags = normalizeTags(
      preferRemovedDetails
        ? [...removed.draft.tags, ...keep.draft.tags]
        : [...keep.draft.tags, ...removed.draft.tags],
    );
    const removedFees = removed.draft.lines.filter(
      (line) => line.role === "fee",
    );

    await scope.transaction(async (txScope) => {
      await deleteLedgerTransactions(txScope, [removeId]);
      await postLedgerTransaction(
        txScope,
        {
          ...keep.draft,
          note,
          tags,
          comment: keep.draft.comment ?? removed.draft.comment,
          lines: [...keep.draft.lines, ...removedFees],
          externalRefs: [
            ...keep.draft.externalRefs,
            ...removed.draft.externalRefs,
          ],
        },
        { replaceId: keepId },
      );
    });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Merge failed"),
    };
  }
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const scope = forUser(user.id);

  try {
    const record = await getLedgerRecord(scope, id);
    if (!record) return { ok: false, error: "Transaction not found" };
    if (isTransferMovement(record.movement)) {
      return {
        ok: false,
        error: "Undo the transfer before deleting this transaction",
      };
    }
    if (isSyncedMovement(record.movement)) {
      return { ok: false, error: "Synced transactions can't be deleted" };
    }
    await deleteLedgerTransactions(scope, [id]);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Delete failed"),
    };
  }
}
