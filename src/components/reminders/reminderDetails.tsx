import type { ReactNode } from "react";

import { useMoney } from "@/hooks/useMoney";
import { reminderMetaSegments } from "@/lib/reminders";
import { cn } from "@/lib/utils";
import type { RecurringPayment } from "@/types/db";

export function ReminderDetails({
  reminder,
  children,
  className,
}: {
  reminder: RecurringPayment;
  children: ReactNode;
  className?: string;
}) {
  const money = useMoney();
  return (
    <div className={cn("min-w-0 flex-1", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-sm font-semibold wrap-anywhere">
          {reminder.label}
        </span>
        {reminder.amount != null && (
          <span className="text-sm font-semibold wrap-anywhere tabular-nums">
            {money(reminder.amount, { currency: reminder.currency ?? "USD" })}
          </span>
        )}
      </div>
      <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-muted-foreground text-meta wrap-anywhere">
          {reminderMetaSegments(reminder).join(" · ")}
        </span>
        {children}
      </div>
      {reminder.note && (
        <p className="text-muted-foreground/90 text-meta mt-1 truncate italic">
          {reminder.note}
        </p>
      )}
    </div>
  );
}
