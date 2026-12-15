"use client";

import { format, parseISO } from "date-fns";

import { useHideAmounts } from "@/hooks/useHideAmounts";
import { formatMoney } from "@/lib/currency";
import { DAY_LABEL_FORMAT } from "@/lib/dates";
import { cn } from "@/lib/utils";

import { BalanceLine } from "./balanceLine";

import type { useDaySpend } from "./useDaySpend";

const CHART_HEIGHT = 56;
const MIN_BAR_HEIGHT = 2;

interface Props {
  daySpend: ReturnType<typeof useDaySpend>;
}

export function DaySpendView({ daySpend }: Props) {
  const { mask } = useHideAmounts();
  const {
    displayCurrency,
    expense,
    income,
    count,
    daysInMonth,
    byDay,
    maxExpense,
    selectedDate,
    setSelectedDate,
    todayInMonth,
    today,
  } = daySpend;

  return (
    <div>
      <div>
        <div className="flex gap-px" style={{ height: CHART_HEIGHT }}>
          {daysInMonth.map((date) => {
            const data = byDay.get(date);
            const ratio =
              maxExpense > 0 ? (data?.expense ?? 0) / maxExpense : 0;
            const height = Math.max(ratio * CHART_HEIGHT, MIN_BAR_HEIGHT);
            const isSelected = date === selectedDate;
            const isAfterToday = todayInMonth && date > today;
            return (
              <button
                key={date}
                type="button"
                onClick={() => !isAfterToday && setSelectedDate(date)}
                disabled={isAfterToday}
                aria-label={format(parseISO(date), DAY_LABEL_FORMAT)}
                className={cn(
                  "group flex min-w-0 flex-1 flex-col justify-end",
                  isAfterToday && "cursor-not-allowed",
                )}
              >
                <span
                  style={{ height }}
                  className={cn(
                    "w-full rounded-sm transition-colors",
                    isSelected
                      ? "bg-primary"
                      : "bg-muted-foreground/25 group-hover:bg-muted-foreground/50",
                    isAfterToday &&
                      "group-hover:bg-muted-foreground/25 opacity-40",
                  )}
                />
              </button>
            );
          })}
        </div>
        <div className="text-muted-foreground text-micro mt-1.5 flex justify-between tabular-nums">
          <span>1</span>
          <span>{daysInMonth.length}</span>
        </div>
      </div>
      <div className="border-border mt-3 border-t pt-3">
        <BalanceLine
          label="Total spent"
          value={mask(formatMoney(expense, displayCurrency))}
          positive
          hint={
            <p className="text-muted-foreground mt-1 text-xs">
              {count === 0
                ? "No expenses"
                : count === 1
                  ? "1 expense"
                  : `${count} expenses`}
              {income > 0 && (
                <span className="text-income font-medium">
                  {" · "}
                  {mask(`+${formatMoney(income, displayCurrency)}`)} in
                </span>
              )}
            </p>
          }
        />
      </div>
    </div>
  );
}
