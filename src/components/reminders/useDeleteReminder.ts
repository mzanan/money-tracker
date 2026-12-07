"use client";

import { useServerAction } from "@/hooks/useServerAction";
import { deleteReminder } from "@/lib/actions/reminders";

import type { RecurringPayment } from "@/types/db";

export function useDeleteReminder(reminder: RecurringPayment) {
  const { run, pending } = useServerAction();

  function handleDelete() {
    run(() => deleteReminder(reminder.id), {
      confirm: `Delete reminder "${reminder.label}"?`,
      success: "Deleted",
    });
  }

  return { handleDelete, pending };
}
