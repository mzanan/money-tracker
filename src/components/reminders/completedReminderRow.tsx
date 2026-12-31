"use client";

import { CheckIcon } from "lucide-react";

import { IconCircle } from "@/components/ui/iconCircle";
import { formatDateShort } from "@/lib/dates";

import { ReminderActionsMenu } from "./reminderActionsMenu";
import { ReminderDetails } from "./reminderDetails";
import { useDeleteReminder } from "./useDeleteReminder";

import type { RecurringPayment } from "@/types/db";

export function CompletedReminderRow({
  reminder,
}: {
  reminder: RecurringPayment;
}) {
  const { handleDelete, pending } = useDeleteReminder(reminder);

  return (
    <li className="rounded-inset group flex items-center gap-3 px-3 py-3">
      <IconCircle tone="muted" className="opacity-70">
        <CheckIcon className="size-4" />
      </IconCircle>

      <ReminderDetails reminder={reminder} className="opacity-70">
        {reminder.last_paid_on && (
          <span className="text-muted-foreground text-caption shrink-0 font-medium tabular-nums">
            Paid {formatDateShort(reminder.last_paid_on)}
          </span>
        )}
      </ReminderDetails>
      <ReminderActionsMenu onDelete={handleDelete} disabled={pending} />
    </li>
  );
}
