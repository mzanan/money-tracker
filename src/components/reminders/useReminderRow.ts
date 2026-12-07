"use client";

import { useState } from "react";

import { daysBetween, reminderMetaSegments } from "@/lib/reminders";
import { useDrawerStep } from "@/components/transactions/drawerStepContext";

import { useDeleteReminder } from "./useDeleteReminder";

import type { RecurringPayment } from "@/types/db";

export function useReminderRow(reminder: RecurringPayment, today: string) {
  const [editOpen, setEditOpen] = useState(false);
  const stepApi = useDrawerStep();
  const { handleDelete, pending } = useDeleteReminder(reminder);

  const diff = daysBetween(today, reminder.next_due_on);
  const tone =
    diff < 0
      ? "text-destructive"
      : diff <= 7
        ? "text-warning"
        : "text-muted-foreground";

  const metaSegments = reminderMetaSegments(reminder);

  return {
    editOpen,
    setEditOpen,
    pending,
    diff,
    tone,
    metaSegments,
    handleDelete,
    stepApi,
  };
}
