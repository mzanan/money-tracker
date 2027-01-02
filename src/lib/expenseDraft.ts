import { z } from "zod";
import { createTransactionSchema } from "@/lib/schemas/transaction";
import { reminderRepeatSchema } from "@/lib/schemas/reminder";

const fields = z.object({
  source: z.string().min(1),
  amount: z.string(),
  currency: z.string(),
  description: z.string(),
  tagsInput: z.string(),
  fee: z.string(),
  date: z.union([z.iso.date(), z.literal("")]),
  time: z.string(),
  repeat: z.boolean(),
  repeatFrequency: reminderRepeatSchema.shape.frequency,
  repeatInterval: z.string(),
});

export const expenseRequest = createTransactionSchema
  .omit({ reminderPayment: true })
  .extend({ kind: z.literal("expense"), source: z.string().min(1) });

const draft = z.object({
  savedAt: z.number(),
  fields,
  request: expenseRequest.optional(),
});

export type ExpenseFields = z.infer<typeof fields>;
export type ExpenseDraft = z.infer<typeof draft>;

const key = "mt:expense-draft:v1";
const lifetime = 30 * 60 * 1000;

export function readExpenseDraft(session: string) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw || !session) return;
    const record = JSON.parse(raw);
    const saved = draft.safeParse(record);
    if (
      record.session === session &&
      saved.success &&
      (saved.data.request || Date.now() - saved.data.savedAt < lifetime)
    )
      return saved.data;
    sessionStorage.removeItem(key);
  } catch {
    return;
  }
}

export function writeExpenseDraft(session: string, value?: ExpenseDraft) {
  if (!session) return false;
  try {
    if (value)
      sessionStorage.setItem(key, JSON.stringify({ session, ...value }));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function finishExpenseDraft(session: string, id: string) {
  if (readExpenseDraft(session)?.request?.submissionId === id)
    writeExpenseDraft(session);
}
