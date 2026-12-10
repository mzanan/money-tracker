"use client";

import { ChevronRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import type { DayTotals } from "@/lib/ledger/days";
import type { MovementScope } from "@/lib/ledger/scope";

import { TappableRow } from "@/components/ui/tappableRow";

import { CanceledGroup } from "./canceledGroup";
import { DayMovements } from "./dayMovements";
import { useDayGroup } from "./useDayGroup";

export function DayGroup({
  day,
  defaultOpen = false,
  open: openProp,
  onToggle,
  title,
  showRowDate = false,
  showBudgetMonthBadges = true,
  recurringNotes,
  currency,
  scope,
  reorderable = false,
}: {
  day: DayTotals;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: () => void;
  title?: string;
  showRowDate?: boolean;
  showBudgetMonthBadges?: boolean;
  recurringNotes?: Set<string>;
  currency?: string;
  scope: MovementScope;
  reorderable?: boolean;
}) {
  const { open, toggle, label, countLabel, incomeLabel, expenseLabel } =
    useDayGroup({ day, defaultOpen, open: openProp, onToggle, title, currency });

  return (
    <section className="border-border/70 grid min-w-0 border-t first-of-type:border-t-0">
      <TappableRow
        type="button"
        justify="between"
        onClick={toggle}
        aria-expanded={open}
        className="focus-visible:ring-ring w-full cursor-pointer focus-visible:ring-2 focus-visible:outline-none"
      >
        <span className="flex min-w-0 items-center gap-2">
          <ChevronRightIcon
            className={cn(
              "text-muted-foreground size-4 shrink-0 transition-transform duration-300 ease-(--ease-soft)",
              open && "rotate-90",
            )}
          />
          <span className="grid min-w-0">
            <span className="text-foreground truncate text-sm font-medium">
              {label}
            </span>
            <span className="text-muted-foreground text-meta">
              {countLabel}
            </span>
          </span>
        </span>
        <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
          {incomeLabel && (
            <span className="text-income text-[15px] font-medium">
              {incomeLabel}
            </span>
          )}
          {expenseLabel && (
            <span className="text-foreground text-[15px] font-medium">
              {expenseLabel}
            </span>
          )}
        </span>
      </TappableRow>
      {open && (
        <div className="grid min-w-0 gap-px">
          <DayMovements
            movements={day.movements}
            scope={scope}
            showRowDate={showRowDate}
            showBudgetMonthBadges={showBudgetMonthBadges}
            recurringNotes={recurringNotes}
            reorderable={reorderable}
          />
          {day.pairs.map((pair) => (
            <CanceledGroup
              key={pair.expense.id}
              pair={pair}
              scope={scope}
              showBudgetMonthBadges={showBudgetMonthBadges}
              recurringNotes={recurringNotes}
            />
          ))}
        </div>
      )}
    </section>
  );
}
