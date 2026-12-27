import { Heading } from "@/components/ui/heading";
import { Surface } from "@/components/ui/surface";
import { PeriodNav } from "@/components/transactions/periodNav";
import { useMoney } from "@/hooks/useMoney";
import {
  MONTH_LABEL_SIZERS,
  formatDayShort,
  formatYearMonthShort,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import { ExpenseSummary } from "./expenseSummary";
import { SummaryRow } from "./summaryRow";
import type { useDashboardView } from "./useDashboardView";

export function DashboardMonth({
  view,
}: {
  view: ReturnType<typeof useDashboardView>;
}) {
  const { month, visibleYearMonth, hasOlder, hasNewer, shiftMonth } = view;
  const { totals, breakdown, native } = month;
  const money = useMoney();
  const latest = view.monthTransactions[0]?.occurredOn;
  return (
    <Surface
      className={cn(
        "@container grid grid-cols-1 content-start gap-4 wrap-anywhere max-sm:p-4 lg:max-xl:px-4 lg:[@media(max-height:54rem)]:gap-3 lg:[@media(max-height:54rem)]:py-4",
        (hasOlder || hasNewer) &&
          "min-h-[32.5rem] sm:min-h-[33rem] lg:min-h-[30.25rem] lg:[@media(max-height:54rem)]:min-h-[27rem]",
      )}
    >
      <div className="grid gap-4 @min-[19rem]:grid-cols-[minmax(0,1fr)_auto] @min-[19rem]:gap-2">
        <div className="flex items-center justify-between gap-2 @min-[19rem]:col-start-2 @min-[19rem]:row-start-1 @min-[19rem]:flex-col @min-[19rem]:items-end @min-[19rem]:justify-start @min-[19rem]:gap-1">
          <PeriodNav
            label={formatYearMonthShort(visibleYearMonth)}
            canPrev={hasOlder}
            canNext={hasNewer}
            onShift={shiftMonth}
            prevLabel="Previous month"
            nextLabel="Next month"
            sizers={MONTH_LABEL_SIZERS}
          />
          {latest &&
            latest.startsWith(visibleYearMonth) &&
            latest < view.today &&
            visibleYearMonth === view.today.slice(0, 7) && (
              <p className="text-muted-foreground text-right text-xs leading-3.5">
                Last entry {formatDayShort(latest)}
              </p>
            )}
        </div>
        {totals && (
          <div className="grid content-start gap-1 @min-[19rem]:col-start-1 @min-[19rem]:row-start-1">
            <Heading
              className="max-sm:text-lg lg:max-xl:text-base"
              aria-live="polite"
            >
              {totals.income === 0
                ? `${money(totals.expense)} spent`
                : totals.net === 0
                  ? "Income matched spending"
                  : `${money(Math.abs(totals.net))} ${totals.net > 0 ? "surplus" : "deficit"}`}
            </Heading>
            <p className="text-muted-foreground text-sm">
              {totals.income === 0
                ? "No income recorded"
                : !breakdown
                  ? "No expenses recorded"
                  : month.spentPercent !== null
                    ? `Spent ${month.spentPercent}% of income`
                    : `Net income · ${money(totals.income)}`}
            </p>
          </div>
        )}
      </div>
      {totals ? (
        breakdown && (
          <ExpenseSummary key={visibleYearMonth} breakdown={breakdown} />
        )
      ) : native.length ? (
        <>
          <Heading>Activity by currency</Heading>
          <p className="text-muted-foreground text-sm">
            Some exchange rates are missing for this month.
          </p>
          <div className="grid max-h-80 gap-4 overflow-y-auto">
            {native.map((row) => (
              <div key={row.currency} className="grid gap-1">
                {row.income !== 0 && (
                  <SummaryRow
                    label="Money in"
                    value={money(row.income, {
                      currency: row.currency,
                      precise: true,
                    })}
                  />
                )}
                {row.expense !== 0 && (
                  <SummaryRow
                    label="Spent"
                    value={money(row.expense, {
                      currency: row.currency,
                      precise: true,
                    })}
                  />
                )}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="text-muted-foreground grid min-h-36 place-items-center text-center text-sm">
          <p>No income or expenses recorded this month.</p>
        </div>
      )}
    </Surface>
  );
}
