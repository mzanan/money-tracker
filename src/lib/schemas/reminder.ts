import { z } from "zod";

import { REMINDER_LABEL_MAX } from "@/lib/reminders";

const reminderFields = {
  label: z.string().trim().min(1, "Name is required").max(REMINDER_LABEL_MAX),
  amount: z.number().finite().positive().nullable().optional(),
  currency: z.string().trim().max(10).nullable().optional(),
  frequency: z.enum(["WEEKLY", "MONTHLY", "YEARLY", "CUSTOM_MONTHS"]),
  intervalMonths: z.number().int().min(1).max(120).nullable().optional(),
  installmentsTotal: z.number().int().min(1).max(600).nullable().optional(),
  fromLastPaid: z.boolean().optional(),
  lastPaidOn: z.iso.date().nullable().optional(),
  nextDueOn: z.iso.date("Invalid date (yyyy-MM-dd)"),
  source: z.string().trim().max(40).nullable().optional(),
  note: z.string().trim().max(280).nullable().optional(),
};

const customMonthsCheck = (data: {
  frequency: string;
  intervalMonths?: number | null;
}) =>
  data.frequency !== "CUSTOM_MONTHS" ||
  (typeof data.intervalMonths === "number" && data.intervalMonths >= 1);

const customMonthsError = {
  message: "Set the number of months",
  path: ["intervalMonths"],
};

export const reminderRepeatSchema = z
  .object({
    label: reminderFields.label,
    frequency: reminderFields.frequency,
    intervalMonths: reminderFields.intervalMonths,
  })
  .refine(customMonthsCheck, customMonthsError);

export type ReminderRepeatInput = z.infer<typeof reminderRepeatSchema>;

export const createReminderSchema = z
  .object({
    ...reminderFields,
    linkTransactionId: z.string().trim().min(1).max(64).nullable().optional(),
  })
  .refine(customMonthsCheck, customMonthsError);

export type CreateReminderInput = z.infer<typeof createReminderSchema>;

export const updateReminderSchema = z
  .object({
    ...reminderFields,
    id: z.string().uuid("Invalid id"),
    expectedUpdatedAt: z.string().min(1),
  })
  .refine(customMonthsCheck, customMonthsError);

export type UpdateReminderInput = z.infer<typeof updateReminderSchema>;
