"use client";

import { useState } from "react";

import { useTimezone } from "@/hooks/useSettings";
import { editedOccurredAt, timeInTz } from "@/lib/dates";

export function useOccurredTime(occurredAt?: string, restoredTime?: string) {
  const timezone = useTimezone();
  const [initialAt, setInitialAt] = useState(
    () => occurredAt ?? new Date().toISOString(),
  );
  const [time, setTime] = useState(
    () => restoredTime ?? timeInTz(initialAt, timezone),
  );

  function occurredAtFor(date: string) {
    return editedOccurredAt({ date, time, initialAt, timezone });
  }

  function reset() {
    const now = new Date().toISOString();
    setInitialAt(now);
    setTime(timeInTz(now, timezone));
  }

  return { time, setTime, occurredAtFor, reset };
}
