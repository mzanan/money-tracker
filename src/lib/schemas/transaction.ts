import { z } from "zod";

import { isSupportedCurrency } from "@/lib/constants/currencies";
import { reminderRepeatSchema } from "@/lib/schemas/reminder";
import { MAX_TAGS_PER_TRANSACTION } from "@/lib/tags";

const flowFieldsSchema = z.object({
  kind: z.enum(["income", "expense"]),
  amount: z
    .number()
    .finite("Invalid amount")
    .positive("Amount must be greater than 0"),
  currency: z
    .string()
    .refine(isSupportedCurrency, { message: "Unsupported currency" }),
});

export const occurredAtSchema = z.iso
  .datetime({ message: "Invalid time" })
  .optional();

const detailFieldsSchema = z.object({
  tags: z
    .array(z.string().trim().min(1).max(40))
    .max(MAX_TAGS_PER_TRANSACTION)
    .optional(),
  note: z.string().trim().max(280).nullable().optional(),
  occurredOn: z.iso.date("Invalid date (yyyy-MM-dd)"),
  occurredAt: occurredAtSchema,
  source: z.string().trim().min(1).max(32).optional(),
});

const transactionFieldsSchema = flowFieldsSchema.extend(
  detailFieldsSchema.shape,
);

export const submissionIdSchema = z
  .uuid("Reload before saving this entry.")
  .toLowerCase();

export function invalidManualEntry(error: z.ZodError) {
  const issue = error.issues[0];
  return {
    ok: false as const,
    error: issue?.path[0] === "submissionId" ? issue.message : "Invalid data",
  };
}

export const createTransactionSchema = transactionFieldsSchema.extend({
  submissionId: submissionIdSchema,
  fee: z
    .number()
    .finite("Invalid fee")
    .positive("Fee must be greater than 0")
    .optional(),
  repeat: reminderRepeatSchema.optional(),
  reminderPayment: z
    .object({
      id: z.uuid(),
      updated_at: z.string(),
      installments_paid: z.number().int().nonnegative(),
    })
    .optional(),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

export const updateTransactionSchema = detailFieldsSchema.extend({
  id: z.string().uuid("Invalid id"),
  flow: flowFieldsSchema.optional(),
});

export type FlowFields = z.infer<typeof flowFieldsSchema>;

export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;
