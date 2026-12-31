"use client";

import { BellPlusIcon, CheckIcon, Loader2Icon } from "lucide-react";

import { dueLabel } from "@/lib/reminders";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { IconCircle } from "@/components/ui/iconCircle";
import { TappableRow } from "@/components/ui/tappableRow";

import { ReminderActionsMenu } from "./reminderActionsMenu";
import { ReminderDetails } from "./reminderDetails";
import { ReminderForm } from "./reminderForm";
import { ReminderFormStep } from "./reminderFormStep";
import { useReminderRow } from "./useReminderRow";

import type { RecurringPayment } from "@/types/db";

export function ReminderRow({
  reminder,
  today,
  onMarkPaid,
  anyPayPending,
  paySubmitting,
}: {
  reminder: RecurringPayment;
  today: string;
  onMarkPaid: () => void;
  anyPayPending: boolean;
  paySubmitting: boolean;
}) {
  const { editOpen, setEditOpen, pending, diff, tone, handleDelete, stepApi } =
    useReminderRow(reminder, today);

  function openEdit() {
    if (stepApi) {
      stepApi.push({
        key: `reminder-edit-${reminder.id}`,
        content: <ReminderFormStep reminder={reminder} onBack={stepApi.pop} />,
      });
    } else {
      setEditOpen(true);
    }
  }

  return (
    <TappableRow as="li" className="group flex-wrap gap-y-1">
      <button
        type="button"
        onClick={openEdit}
        aria-label={`Edit ${reminder.label}`}
        className="flex min-w-0 grow basis-56 cursor-pointer items-center gap-3 text-left"
      >
        <IconCircle tone={diff < 0 ? "destructive" : "primary"}>
          <BellPlusIcon className="size-4" />
        </IconCircle>

        <ReminderDetails reminder={reminder}>
          <span
            className={cn(
              "text-caption shrink-0 font-medium tabular-nums",
              tone,
            )}
          >
            {dueLabel(reminder.next_due_on, today)}
          </span>
        </ReminderDetails>
      </button>

      <div className="ml-auto flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={onMarkPaid}
          disabled={pending || anyPayPending}
          className="text-primary min-h-11"
        >
          {paySubmitting ? (
            <Loader2Icon className="animate-spin" />
          ) : (
            <CheckIcon />
          )}
          Mark paid
        </Button>

        <ReminderActionsMenu
          onEdit={openEdit}
          onDelete={handleDelete}
          disabled={pending}
        />
      </div>

      <ReminderForm
        reminder={reminder}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </TappableRow>
  );
}
