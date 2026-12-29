"use client";

import type { DashboardFund } from "@/lib/ledger/emergencyFund";
import type { DashboardDebt } from "@/lib/ledger/dashboardDebts";
import { useRef } from "react";

import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useMoney } from "@/hooks/useMoney";
import { formatAmount } from "@/lib/currency";
import {
  formatDateShort,
  formatMonthLong,
  formatMonthShort,
  shiftYearMonth,
  formatYearMonthLong,
  formatYearMonthShort,
} from "@/lib/dates";
import { dashboardLabel } from "@/lib/ledger/dashboard";
import { expenseName } from "@/lib/ledger/expenseBreakdown";
import { cn } from "@/lib/utils";
import type { RecurringPayment } from "@/types/db";
import type { Movement } from "@/types/ledger";

import { Heading } from "@/components/ui/heading";
import { Surface } from "@/components/ui/surface";
import { AmountsToggle } from "@/components/transactions/amountsToggle";
import { PeriodNav } from "@/components/transactions/periodNav";

import { DashboardBalance } from "./dashboardBalance";
import { DashboardMonth } from "./dashboardMonth";
import { useDashboardView } from "./useDashboardView";

interface Props {
  sources: string[];
  fund?: DashboardFund | null;
  debts?: DashboardDebt[] | null;
  yearMonth: string;
  movements: Movement[];
  reminders: RecurringPayment[];
}

export function DashboardView(props: Props) {
  const v = useDashboardView(props);
  return (
    <div
      className={cn(
        "mx-auto grid w-full max-w-xl gap-6 *:min-w-0 max-lg:pt-3 lg:max-w-none lg:grid-cols-2",
        v.hasAnyData &&
          "lg:-mt-5 lg:-mb-7 lg:h-[calc(100dvh-2.5rem)] lg:max-h-[60rem] lg:min-h-min lg:grid-rows-[auto_auto_1fr] lg:gap-y-4 lg:[@media(max-height:49rem)]:-mt-7 lg:[@media(max-height:49rem)]:-mb-9 lg:[@media(max-height:49rem)]:h-[calc(100dvh-1.5rem)] lg:[@media(max-height:49rem)]:gap-y-2.5",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 max-lg:-mb-1 lg:col-span-2">
        <Heading as="h1" size="page">
          Dashboard
        </Heading>
        <div className="flex items-center gap-2 text-sm font-medium sm:text-base">
          {formatDateShort(v.today)}
          <AmountsToggle />
        </div>
      </div>
      <DashboardMonth view={v} />
      {(props.debts !== undefined ||
        v.balance.hasEntries ||
        props.reminders.length > 0) && (
        <DashboardBalance
          fund={props.fund}
          reminders={props.reminders}
          sources={props.sources}
          balance={v.balance}
          debts={props.debts}
        />
      )}
      {v.hasAnyData && <SpendingTrend view={v} />}
    </div>
  );
}

function SpendingTrend({
  view,
}: {
  view: ReturnType<typeof useDashboardView>;
}) {
  const { mask } = useHideAmounts();
  const {
    trend,
    trendMax,
    currency,
    visibleYearMonth,
    setVisibleYearMonth,
    previous,
    next,
  } = view;
  const first = trend[0].month;
  const last = trend[trend.length - 1].month;
  const from =
    first.slice(0, 4) === last.slice(0, 4)
      ? formatMonthShort(first)
      : formatYearMonthShort(first);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  function page(direction: number) {
    const target = direction < 0 ? previous : next;
    if (target) setVisibleYearMonth(target);
  }
  return (
    <Surface className="grid gap-4 max-sm:p-4 lg:col-span-2 lg:grid-rows-[auto_1fr_auto] lg:gap-3 lg:py-4 lg:[@media(max-height:54rem)]:gap-2 lg:[@media(max-height:54rem)]:py-3">
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-3">
        <Heading size="group" className="mr-auto">
          Monthly spending · {currency}
        </Heading>
        <PeriodNav
          label={`${from} – ${formatYearMonthShort(last)}`}
          canPrev={!!previous}
          canNext={!!next}
          onShift={page}
          prevLabel="Previous six months"
          nextLabel="Next six months"
          sizers={["May 2000 – May 2000"]}
        />
      </div>
      <div
        className="grid touch-pan-y touch-pinch-zoom grid-cols-6 gap-2"
        onPointerDown={(event) => {
          swiped.current = false;
          touch.current =
            event.pointerType === "touch" && event.isPrimary
              ? { x: event.clientX, y: event.clientY }
              : null;
        }}
        onPointerCancel={() => {
          touch.current = null;
        }}
        onPointerUp={(event) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
          swiped.current = true;
          page(dx < 0 ? 1 : -1);
        }}
        onClickCapture={(event) => {
          if (swiped.current && event.detail > 0) event.stopPropagation();
        }}
      >
        {trend.map(({ month, expense, hasData }) => {
          const selected = month === visibleYearMonth;
          const amount = !hasData
            ? "—"
            : expense === null
              ? "N/A"
              : mask(formatAmount(expense, currency, { compact: true }));
          return (
            <button
              key={month}
              type="button"
              aria-pressed={selected}
              aria-label={`${formatYearMonthLong(month)}, ${amount}`}
              disabled={!hasData}
              onClick={() => setVisibleYearMonth(month)}
              className="group flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-lg disabled:cursor-default"
            >
              <span className="text-muted-foreground text-micro mt-auto wrap-anywhere tabular-nums">
                {amount}
              </span>
              <span className="flex h-24 w-full items-end justify-center lg:h-auto lg:min-h-24 lg:flex-1">
                {expense !== null && expense > 0 && (
                  <span
                    className={cn(
                      "w-3/5 max-w-16 rounded-t-lg transition-colors duration-300",
                      selected
                        ? "bg-primary"
                        : "bg-primary/30 group-hover:bg-primary/50",
                    )}
                    style={{
                      height: `${Math.max((expense / trendMax) * 100, 2)}%`,
                    }}
                  />
                )}
              </span>
              <span
                className={cn(
                  "text-xs font-medium",
                  selected
                    ? "text-primary font-semibold"
                    : "text-muted-foreground group-hover:text-foreground",
                )}
              >
                {formatMonthShort(month)}
              </span>
            </button>
          );
        })}
      </div>
      <TrendSummary view={view} />
    </Surface>
  );
}

function TrendSummary({ view }: { view: ReturnType<typeof useDashboardView> }) {
  const { comparison, visibleYearMonth, month, trend, today } = view;
  const money = useMoney();
  const { hideAmounts } = useHideAmounts();
  const previous = shiftYearMonth(visibleYearMonth, -1);
  const prior = formatMonthLong(previous);
  const label = formatMonthLong(visibleYearMonth);
  const before = trend.find((item) => item.month === previous);
  const days = comparison?.days;
  const period = days
    ? days === 1
      ? `${prior} 1`
      : `the first ${days} days of ${prior}`
    : prior;
  const driver = comparison?.driver;
  const expense = month.totals?.expense;
  function summary() {
    if (month.native.length) return `Missing exchange rates for ${label}.`;
    if (!expense) return `No recorded spending in ${label}.`;
    if (!comparison) {
      const total = `You spent ${money(expense)} in ${label}.`;
      if (visibleYearMonth > today.slice(0, 7)) return total;
      return before?.expense === 0
        ? `${total} No spending was recorded in ${prior}.`
        : `${total} No comparable total for ${prior}.`;
    }
    const comparedTo = days === 1 ? `on ${period}` : `in ${period}`;
    if (!comparison.delta) return `You spent the same as ${comparedTo}.`;
    const direction = comparison.delta > 0 ? "more" : "less";
    const change = `${money(Math.abs(comparison.delta))} ${direction}`;
    const when = days ? "" : ` in ${label}`;
    return (
      <>
        You spent <strong className="font-semibold">{change}</strong>
        {when} than {comparedTo}.
        {driver && (
          <span className="text-muted-foreground">
            {" "}
            Spending on {dashboardLabel(
              expenseName(driver.label),
              hideAmounts,
            )}{" "}
            {driver.change > 0 ? "increased" : "decreased"} by{" "}
            {money(Math.abs(driver.change))}.
          </span>
        )}
      </>
    );
  }
  return (
    <p
      aria-live="polite"
      className="border-border min-h-24 border-t pt-3 text-sm wrap-anywhere sm:min-h-14 lg:min-h-9 lg:max-xl:min-h-14"
    >
      {summary()}
    </p>
  );
}
