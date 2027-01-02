import { z } from "zod";

import { CURRENCY_CODES } from "@/lib/constants/currencies";
import { normalizeSource } from "@/lib/constants/sources";

const currency = z.enum(CURRENCY_CODES);
const date = z.iso.date();
const uuid = z.uuid().toLowerCase();

export const openDebtSchema = z.strictObject({
  requestId: uuid,
  creditor: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine((name) => !name.includes("\0")),
  currency,
  balance: z.number().nonnegative().nullable(),
  openedOn: date,
  nextDue: z
    .strictObject({
      on: date,
      amount: z.number().positive().nullable(),
    })
    .nullable(),
});

export const debtPaymentSchema = z.strictObject({
  requestId: uuid,
  debtId: uuid,
  linkVersion: uuid.optional(),
  replacesEntryId: uuid.optional(),
  expectedBalance: z.number().nullable().optional(),
  currency,
  principal: z.number().positive(),
  source: z.string().max(32).transform(normalizeSource).pipe(z.string()),
  occurredOn: date,
});

export const nextDebtDueSchema = z.strictObject({
  debtId: uuid,
  currency,
  on: date,
  amount: z.number().positive(),
});

export type NextDebtDue = z.output<typeof nextDebtDueSchema>;
export type OpenDebt = z.output<typeof openDebtSchema>;
export type DebtPayment = z.output<typeof debtPaymentSchema>;

export const debtReminderSchema = z.strictObject({
  debtId: uuid,
  reminderId: uuid,
  confirmed: z.literal(true),
  on: date,
  currency,
  amount: z.number().positive(),
});

export const unlinkReminderSchema = debtReminderSchema
  .pick({ debtId: true, reminderId: true, confirmed: true })
  .extend({ linkVersion: uuid });

export type UnlinkReminder = z.output<typeof unlinkReminderSchema>;
export type DebtReminder = z.output<typeof debtReminderSchema>;
