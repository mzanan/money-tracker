"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { actionErrorMessage } from "@/lib/actionErrorMessage";
import { isValidTimezone } from "@/lib/dates";
import { forUser } from "@/lib/db/scope";
import {
  getLedgerRecords,
  postLedgerTransaction,
  type LedgerRecord,
} from "@/lib/data/ledgerWrites";
import { timeEditLocked } from "@/lib/ledger/edits";
import { localDayBounds, timeBetween } from "@/lib/ledger/reorder";
import { getUser } from "@/lib/session";

import type { ActionResult } from "./transactions";

const moveMovementSchema = z.object({
  id: z.string().uuid("Invalid id"),
  aboveId: z.string().uuid("Invalid id").nullable(),
  belowId: z.string().uuid("Invalid id").nullable(),
  timezone: z.string().refine(isValidTimezone, "Invalid timezone"),
});

export type MoveMovementInput = z.infer<typeof moveMovementSchema>;

function touchesDay(record: LedgerRecord | null, day: string): boolean {
  return !record || record.draft.lines.some((line) => line.occurredOn === day);
}

export async function moveMovement(
  input: MoveMovementInput,
): Promise<ActionResult> {
  const parsed = moveMovementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid data" };
  const { id, aboveId, belowId, timezone } = parsed.data;
  if (!aboveId && !belowId) return { ok: false, error: "Nothing to move" };

  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const scope = forUser(user.id);

  try {
    const ids = [id, aboveId, belowId].filter((value) => value !== null);
    const records = await getLedgerRecords(scope, ids);
    const record = records.get(id);
    const above = aboveId ? records.get(aboveId) : null;
    const below = belowId ? records.get(belowId) : null;
    if (!record || above === undefined || below === undefined) {
      return { ok: false, error: "Transaction not found" };
    }
    if (timeEditLocked(record.movement)) {
      return { ok: false, error: "This movement keeps its own time" };
    }
    const day = record.draft.occurredOn;
    const aboveAt = above?.draft.occurredAt ?? null;
    const belowAt = below?.draft.occurredAt ?? null;
    if (
      !touchesDay(above, day) ||
      !touchesDay(below, day) ||
      (aboveAt && belowAt && Date.parse(aboveAt) < Date.parse(belowAt))
    ) {
      return { ok: false, error: "The list changed, reload and retry" };
    }
    const occurredAt = timeBetween(
      aboveAt,
      belowAt,
      localDayBounds(day, timezone),
    );
    if (!occurredAt) {
      return {
        ok: false,
        error: "No room between these two, set the time from Edit",
      };
    }
    await postLedgerTransaction(
      scope,
      { ...record.draft, occurredAt },
      { replaceId: record.movement.id, expected: record.draft },
    );
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return { ok: false, error: actionErrorMessage(error, "Reorder failed") };
  }
}
