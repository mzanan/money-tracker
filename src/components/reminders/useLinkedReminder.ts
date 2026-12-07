"use client";

import { useState } from "react";
import { toast } from "sonner";

import { getLinkedReminder } from "@/lib/actions/reminders";

import type { RecurringPayment } from "@/types/db";

export function useLinkedReminder(id: string | null) {
  const [reminder, setReminder] = useState<RecurringPayment | null>(null);
  const [pending, setPending] = useState(false);

  async function load(): Promise<RecurringPayment | null> {
    if (!id || pending) return null;
    setPending(true);
    try {
      const result = await getLinkedReminder(id);
      if (!result.ok || !result.data) {
        toast.error(result.ok ? "Reminder not found" : result.error);
        return null;
      }
      setReminder(result.data);
      return result.data;
    } catch {
      toast.error("Could not load the reminder");
      return null;
    } finally {
      setPending(false);
    }
  }

  return { reminder, load };
}
