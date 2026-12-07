"use client";

import { CheckIcon } from "lucide-react";

import { IconCircle } from "@/components/ui/iconCircle";
import { useMoney } from "@/hooks/useMoney";
import { formatDateShort } from "@/lib/dates";
import { reminderMetaSegments } from "@/lib/reminders";

import { ReminderActionsMenu } from "./reminderActionsMenu";
import { useDeleteReminder } from "./useDeleteReminder";

import type { RecurringPayment } from "@/types/db";

export function CompletedReminderRow({
  reminder,
}: {
  reminder: RecurringPayment;
}) {
  const metaSegments = reminderMetaSegments(reminder);
  const money = useMoney();
  const { handleDelete, pending } = useDeleteReminder(reminder);

  return (
    <li className="rounded-inset group flex items-center gap-3 px-3 py-3">
      <IconCircle tone="muted" className="opacity-70">
        <CheckIcon className="size-4" />
      </IconCircle>

      <div className="min-w-0 flex-1 opacity-70">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-sm font-semibold">
            {reminder.label}
          </span>
          {reminder.amount != null && (
            <span className="shrink-0 text-sm font-semibold tabular-nums">
              {money(reminder.amount, { currency: reminder.currency ?? "USD" })}
            </span>
          )}
        </div>
        <div className="mt-0.5 flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground text-meta truncate">
            {metaSegments.join(" · ")}
          </span>
          {reminder.last_paid_on && (
            <span className="text-muted-foreground text-caption shrink-0 font-medium tabular-nums">
              Paid {formatDateShort(reminder.last_paid_on)}
            </span>
          )}
        </div>
        {reminder.note && (
          <p className="text-muted-foreground/90 text-meta mt-1 truncate italic">
            {reminder.note}
          </p>
        )}
      </div>
      <ReminderActionsMenu onDelete={handleDelete} disabled={pending} />
    </li>
  );
}
