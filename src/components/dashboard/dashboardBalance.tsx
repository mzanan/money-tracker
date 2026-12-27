import { CalendarDaysIcon } from "lucide-react";
import { useState } from "react";

import { DashboardPanel } from "@/components/transactions/dashboardPanel";
import { DrawerCloseButton } from "@/components/ui/drawer";
import { Heading } from "@/components/ui/heading";
import { Surface } from "@/components/ui/surface";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TextAction } from "@/components/ui/textAction";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useMoney } from "@/hooks/useMoney";
import { formatAmount } from "@/lib/currency";
import {
  formatDateShort,
  formatDayShort,
  formatYearMonthShort,
} from "@/lib/dates";
import { dashboardLabel, type dashboardBalance } from "@/lib/ledger/dashboard";
import { cn } from "@/lib/utils";
import type { RecurringPayment } from "@/types/db";

import { SummaryRow } from "./summaryRow";

function PaymentTable({
  rows,
  today,
  firstShortIndex = null,
}: {
  rows: RecurringPayment[];
  today: string;
  firstShortIndex?: number | null;
}) {
  const money = useMoney();
  const { mask, hideAmounts } = useHideAmounts();
  const code = rows[0]?.currency;
  const single =
    code && rows.every((row) => row.currency === code) ? code : null;
  return (
    <Table containerClassName="border-0" className="table-fixed text-sm">
      <TableHeader className="bg-transparent">
        <TableRow className="text-muted-foreground text-xs">
          <TableHead className="w-1/4 font-medium">Due</TableHead>
          <TableHead className="font-medium">Payment</TableHead>
          <TableHead className="w-[32%] text-right font-medium">
            {single ?? "Amount"}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ id, next_due_on: date, label, amount, currency }, i) => {
          const short = firstShortIndex !== null && i >= firstShortIndex;
          const sameYear = today.slice(0, 4) === date.slice(0, 4);
          return (
            <TableRow
              key={id + ":" + date}
              className={cn(
                "even:bg-foreground/[0.035] wrap-anywhere",
                short && "text-destructive",
              )}
            >
              <TableCell
                className={cn(
                  "rounded-l-lg py-3 text-xs",
                  !short && "text-muted-foreground",
                )}
              >
                <time dateTime={date}>
                  {date === today
                    ? "Today"
                    : sameYear
                      ? formatDayShort(date)
                      : formatDateShort(date)}
                </time>
              </TableCell>
              <TableCell className="py-3 font-medium">
                {dashboardLabel(label, hideAmounts)}
                {short && <span className="block text-xs">Not covered</span>}
              </TableCell>
              <TableCell className="rounded-r-lg py-3 text-right font-semibold tabular-nums">
                {amount == null || !currency
                  ? "Unknown"
                  : single
                    ? mask(formatAmount(amount, currency))
                    : money(amount, { currency })}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export function DashboardBalance({
  balance,
}: {
  balance: ReturnType<typeof dashboardBalance>;
}) {
  const money = useMoney();
  const [panel, setPanel] = useState<"pending" | "earlier" | null>(null);
  const { payments, total: available, known } = balance;
  const {
    month,
    today,
    pending,
    earlier,
    later,
    total,
    left,
    firstShortIndex,
    firstShortOn,
  } = payments;
  const reviewLabel = `${earlier.length} past payment${earlier.length === 1 ? "" : "s"} to review`;
  const count = pending.length;
  const headline = !count
    ? "No pending payments recorded this month"
    : total === null
      ? "Payment total unavailable"
      : left === null
        ? `${money(total)} due this month`
        : left < 0
          ? `${money(-left)} short this month`
          : `${money(left)} left after payments`;
  const dueLabel = `${count} payment${count === 1 ? "" : "s"} due`;
  return (
    <Surface className="grid grid-cols-1 content-start gap-4 wrap-anywhere max-sm:p-4 lg:max-xl:px-4 lg:max-xl:[&_td]:px-1 lg:max-xl:[&_th:first-child]:w-16 lg:max-xl:[&_th:last-child]:w-20 lg:[@media(max-height:58rem)]:gap-3 lg:[@media(max-height:58rem)]:py-4 lg:[@media(max-height:58rem)]:[&_td]:py-2">
      <div className="text-muted-foreground flex min-h-7 items-center justify-between gap-2 text-sm font-medium">
        <span>Payment outlook</span>
        <span>{formatYearMonthShort(month)}</span>
      </div>
      <Heading className="max-sm:text-lg lg:max-xl:text-lg" aria-live="polite">
        {headline}
      </Heading>
      {(available !== null || count > 0) && (
        <div
          className={cn(
            "grid gap-2",
            count > 0 &&
              left !== null &&
              "lg:[&>div>span:first-child]:text-muted-foreground lg:grid-cols-2 lg:gap-4 lg:*:grid lg:*:justify-start lg:*:gap-1",
          )}
        >
          {available !== null && (
            <SummaryRow label="Available today" value={money(available)} />
          )}
          {count > 0 && (
            <SummaryRow
              label={dueLabel}
              value={left !== null && total !== null ? money(total) : ""}
            />
          )}
        </div>
      )}
      {count > 0 ? (
        <>
          {total === null ? (
            <p className="text-muted-foreground text-sm">
              {payments.missingAmount &&
                "Some payments have no amount or currency. "}
              {payments.missingRate && "Some exchange rates are missing."}
            </p>
          ) : (
            available === null && (
              <p className="text-muted-foreground text-sm">
                {known
                  ? "Missing exchange rates for your balance."
                  : "Missing starting balances for some accounts."}
              </p>
            )
          )}
          <PaymentTable
            rows={pending.slice(0, 5)}
            today={today}
            firstShortIndex={firstShortIndex}
          />
          {count > 5 && (
            <TextAction
              className="text-primary justify-center py-1"
              aria-haspopup="dialog"
              onClick={() => setPanel("pending")}
            >
              View all {count} payments
              {firstShortOn &&
                firstShortIndex !== null &&
                firstShortIndex >= 5 &&
                ` · Short on ${formatDayShort(firstShortOn)}`}
            </TextAction>
          )}
        </>
      ) : (
        later && (
          <div className="grid gap-2">
            <p className="text-muted-foreground text-sm">
              Next scheduled payment
            </p>
            <PaymentTable rows={[later]} today={today} />
          </div>
        )
      )}
      {earlier.length > 0 && (
        <TextAction
          className="border-border text-muted-foreground gap-2 border-t pt-3 pb-1"
          aria-haspopup="dialog"
          onClick={() => setPanel("earlier")}
        >
          <CalendarDaysIcon aria-hidden className="size-4 shrink-0" />
          {reviewLabel}
        </TextAction>
      )}
      <DashboardPanel
        title={panel === "earlier" ? reviewLabel : dueLabel}
        open={panel !== null}
        onClose={() => setPanel(null)}
      >
        <DrawerCloseButton className="inline-flex" />
        {panel === "earlier" && (
          <p className="text-muted-foreground text-sm">
            No matching payment found. Excluded from this month’s total.
          </p>
        )}
        {panel && (
          <PaymentTable
            rows={panel === "pending" ? pending : earlier}
            today={today}
            firstShortIndex={panel === "pending" ? firstShortIndex : null}
          />
        )}
      </DashboardPanel>
    </Surface>
  );
}
