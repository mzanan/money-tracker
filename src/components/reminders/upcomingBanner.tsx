"use client";

import { BellRingIcon, ChevronDownIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useMoney } from "@/hooks/useMoney";
import { REMINDER_BANNER_DAYS } from "@/lib/constants/reminders";
import { dueSummary, dueLabel, dueSoon } from "@/lib/reminders";
import type { RecurringPayment } from "@/types/db";

export function UpcomingBanner({
  reminders,
  today,
  onOpen,
  withinDays = REMINDER_BANNER_DAYS,
}: {
  reminders: RecurringPayment[];
  today: string;
  onOpen: () => void;
  withinDays?: number;
}) {
  const money = useMoney();
  const soon = dueSoon(reminders, today, withinDays);
  if (!soon.length) return null;

  const summary = dueSummary(soon, today);
  return (
    <details className="group rounded-card border-border bg-card text-card-foreground mb-2 border">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <BellRingIcon
          className={
            soon[0].next_due_on < today
              ? "text-destructive size-4 shrink-0"
              : "text-primary size-4 shrink-0"
          }
        />
        {summary}
        <ChevronDownIcon className="ml-auto size-4 shrink-0 group-open:rotate-180" />
      </summary>
      <div className="max-h-52 overflow-auto px-3">
        {soon.map(({ id, label, next_due_on, amount, currency }) => (
          <div
            key={id}
            className="border-border flex flex-wrap items-center justify-between gap-x-2 border-t py-2 text-sm"
          >
            <div className="min-w-0 wrap-anywhere">
              {label}
              <div
                className={
                  next_due_on < today
                    ? "text-destructive text-xs"
                    : "text-muted-foreground text-xs"
                }
              >
                {dueLabel(next_due_on, today)}
              </div>
            </div>
            {amount != null && currency && (
              <span className="font-medium wrap-anywhere">
                {money(amount, { currency })}
              </span>
            )}
          </div>
        ))}
      </div>
      <Button variant="ghost" className="w-full" onClick={onOpen}>
        Open calendar
      </Button>
    </details>
  );
}
