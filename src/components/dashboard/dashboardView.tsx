"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { useMoney } from "@/hooks/useMoney";
import { formatYearMonthLong } from "@/lib/dates";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/emptyState";
import { Heading } from "@/components/ui/heading";
import { Surface } from "@/components/ui/surface";
import { TextAction } from "@/components/ui/textAction";
import { CashActionDrawer } from "@/components/cash/cashActionDrawer";
import { useCashActionDrawer } from "@/components/cash/useCashActionDrawer";
import { MonthView } from "@/components/transactions/monthView";

import { SpendingBreakdown } from "./spendingBreakdown";
import { SpendProjectionCard } from "./spendProjectionCard";
import { UnusualExpensesCard } from "./unusualExpensesCard";
import { useDashboardView } from "./useDashboardView";

import { ALL_SOURCES } from "@/lib/constants/sources";
import type { Location, RecurringPayment } from "@/types/db";
import type { Movement } from "@/types/ledger";

interface Props {
  yearMonth: string;
  movements: Movement[];
  places: Location[];
  reminders: RecurringPayment[];
  today: string;
  withdrawalSources: string[];
}

export function DashboardView({
  yearMonth,
  movements,
  places,
  reminders,
  today,
  withdrawalSources,
}: Props) {
  const money = useMoney();
  const cash = useCashActionDrawer();
  const v = useDashboardView({ yearMonth, movements });

  return (
    <div className="mx-auto grid w-full max-w-xl gap-5 *:min-w-0 lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:mb-2">
        <Heading as="h1" size="page">
          Dashboard
        </Heading>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm-touch"
            aria-label="Previous month"
            disabled={!v.hasOlder}
            onClick={() => v.shiftMonth(-1)}
          >
            <ChevronLeftIcon />
          </Button>
          <span className="min-w-28 text-center text-sm font-medium">
            {formatYearMonthLong(v.visibleYearMonth)}
          </span>
          <Button
            variant="ghost"
            size="icon-sm-touch"
            aria-label="Next month"
            disabled={!v.hasNewer}
            onClick={() => v.shiftMonth(1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      </div>

      <Surface padding="md" className="grid gap-3 lg:col-span-2">
        <span className="text-eyebrow">Monthly trend</span>
        {v.hasAnyData ? (
          <div className="flex items-end justify-between gap-2">
            {v.trend.map((month) => (
              <button
                key={month.month}
                type="button"
                aria-pressed={month.month === v.visibleYearMonth}
                disabled={!month.hasData}
                onClick={
                  month.hasData
                    ? () => v.setVisibleYearMonth(month.month)
                    : undefined
                }
                className={cn(
                  "group flex flex-1 flex-col items-center gap-1.5 rounded-lg",
                  month.hasData ? "cursor-pointer" : "cursor-default",
                )}
              >
                <span className="text-muted-foreground text-micro tabular-nums">
                  {month.hasData ? money(month.expense, { compact: true }) : ""}
                </span>
                <span className="flex h-24 w-full items-end justify-center lg:h-40">
                  <span
                    className={cn(
                      "w-3/5 max-w-16 rounded-t-lg transition-colors duration-300",
                      !month.hasData
                        ? "bg-muted"
                        : month.month === v.visibleYearMonth
                          ? "bg-primary"
                          : "bg-primary/30 group-hover:bg-primary/50",
                    )}
                    style={{
                      height: `${v.trendMax > 0 ? Math.max((month.expense / v.trendMax) * 100, 2) : 2}%`,
                    }}
                  />
                </span>
                <span
                  className={cn(
                    "text-micro font-medium",
                    !month.hasData
                      ? "text-muted-foreground"
                      : month.month === v.visibleYearMonth
                        ? "text-foreground"
                        : "text-muted-foreground group-hover:text-foreground",
                  )}
                >
                  {month.label}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <EmptyState>No transactions yet.</EmptyState>
        )}
        <div className="border-border flex items-center justify-between gap-3 border-t pt-3 text-sm">
          <span className="text-muted-foreground">
            Spent {formatYearMonthLong(v.visibleYearMonth)}
          </span>
          <span className="font-semibold tabular-nums">
            {money(v.monthExpense)}
          </span>
        </div>
        <div className="-mt-1.5 flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">
            Average per day (non-daily excluded)
          </span>
          <span className="font-semibold tabular-nums">
            {money(v.avgPerDay)}
          </span>
        </div>
        <div className="-mt-1.5 flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">Non-daily costs</span>
          <span className="font-semibold tabular-nums">
            {money(v.fixedExpense)}
          </span>
        </div>
      </Surface>

      <SpendProjectionCard
        yearMonth={v.visibleYearMonth}
        today={today}
        monthTransactions={v.monthTransactions}
        lifetimeMovements={movements}
        reminders={reminders}
        recurringNotes={v.recurringNotes}
      />

      <SpendingBreakdown
        transactions={v.monthTransactions}
        places={places}
        selectedTag={v.selectedTag}
        onSelectTag={v.setSelectedTag}
        selectedPlace={v.selectedPlace}
        onSelectPlace={v.setSelectedPlace}
      />

      <Surface padding="md" className="grid gap-3">
        <span className="text-eyebrow">Top merchants</span>
        {v.topMerchants.length > 0 ? (
          <ul className="grid gap-2">
            {v.topMerchants.map((merchant) => (
              <li
                key={merchant.label}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <span className="min-w-0 truncate font-medium">
                  {merchant.label}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {money(merchant.total)}
                  <span className="text-muted-foreground text-caption ml-1.5 font-normal">
                    ×{merchant.count}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState>No expenses this month.</EmptyState>
        )}
      </Surface>

      <UnusualExpensesCard
        monthTransactions={v.monthTransactions}
        recurringNotes={v.recurringNotes}
      />

      {v.cashBalances.length > 0 && (
        <Surface padding="md" className="grid gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-eyebrow">Cash on hand</span>
            <div className="flex items-center gap-3">
              {withdrawalSources.length > 0 && (
                <TextAction size="xs" onClick={cash.openWithdraw}>
                  Withdraw cash
                </TextAction>
              )}
              <TextAction size="xs" onClick={cash.openExchange}>
                Exchange cash
              </TextAction>
            </div>
          </div>
          <ul className="grid gap-2">
            {v.cashBalances.map(({ currency, name, balance }) => (
              <li
                key={currency}
                className="flex items-baseline justify-between gap-3 text-sm"
              >
                <span className="font-medium">{name}</span>
                <span
                  className={cn(
                    "font-semibold tabular-nums",
                    balance < 0 && "text-destructive",
                  )}
                >
                  {money(balance, { currency })}
                </span>
              </li>
            ))}
          </ul>
        </Surface>
      )}

      {v.filteredList.length > 0 && (
        <MonthView
          movements={v.filteredList}
          scope={ALL_SOURCES}
          emptyLabel="No transactions."
          recurringNotes={v.recurringNotes}
        />
      )}
      <CashActionDrawer
        open={cash.open}
        action={cash.shownAction}
        onClose={cash.close}
        withdrawalSources={withdrawalSources}
      />
    </div>
  );
}
