import type { DashboardFund } from "@/lib/ledger/emergencyFund";
import type { RecurringPayment } from "@/types/db";
import { FundOverview } from "./fundOverview";
import { CalendarDaysIcon } from "lucide-react";
import { useState } from "react";

import { DashboardPanel } from "@/components/transactions/dashboardPanel";
import { DrawerCloseButton } from "@/components/ui/drawer";
import { Heading } from "@/components/ui/heading";
import { Surface } from "@/components/ui/surface";
import { PaymentTable } from "@/components/reminders/paymentTable";
import { TextAction } from "@/components/ui/textAction";
import { useMoney } from "@/hooks/useMoney";
import { formatDayShort, formatYearMonthShort } from "@/lib/dates";
import { type dashboardBalance } from "@/lib/ledger/dashboard";
import { cn } from "@/lib/utils";

import type { DashboardDebt } from "@/lib/ledger/dashboardDebts";
import { DebtOverview } from "./debtOverview";
import { SummaryRow } from "./summaryRow";

export function DashboardBalance({
  balance,
  debts,
  fund,
  sources = [],
  reminders = [],
}: {
  fund?: DashboardFund | null;
  sources?: string[];
  reminders?: RecurringPayment[];
  debts?: DashboardDebt[] | null;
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
  const separate = debts !== undefined;
  const headline =
    debts === null
      ? "Payment total unavailable"
      : !count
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
              "lg:[&>div>span:first-child]:text-muted-foreground lg:max-w-sm lg:grid-cols-2 lg:gap-4 lg:*:grid lg:*:justify-start lg:*:gap-1",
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
                {fund === null ||
                (fund?.accounts.length && fund.funded === null)
                  ? "Reserve balance unavailable."
                  : known
                    ? "Missing exchange rates for your balance."
                    : "Missing starting balances for some accounts."}
              </p>
            )
          )}
          {!separate && (
            <PaymentTable
              rows={pending.slice(0, 5)}
              today={today}
              firstShortIndex={firstShortIndex}
            />
          )}
          {(separate || count > 5) && (
            <TextAction
              className="text-primary justify-center py-1"
              aria-haspopup="dialog"
              onClick={() => setPanel("pending")}
            >
              {!separate
                ? `View all ${count} payments`
                : "View upcoming payments"}
              {firstShortOn &&
                firstShortIndex !== null &&
                (separate || firstShortIndex >= 5) &&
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
      {debts !== undefined && (
        <DebtOverview debts={debts} today={today} reminders={reminders} />
      )}
      {fund !== undefined && <FundOverview fund={fund} sources={sources} />}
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
