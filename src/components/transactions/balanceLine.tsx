import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function BalanceLine({
  label,
  value,
  positive,
  hint,
}: {
  label: string;
  value: string;
  positive: boolean;
  hint?: ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-2">
        <span className="text-muted-foreground text-xs">{label}</span>
        <span
          className={cn(
            "text-sm font-semibold tabular-nums",
            positive ? "text-foreground" : "text-expense",
          )}
        >
          {value}
        </span>
      </div>
      {hint}
    </div>
  );
}
