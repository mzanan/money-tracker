import {
  Table,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StripedRows } from "@/components/ui/stripedRows";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useMoney } from "@/hooks/useMoney";
import { formatAmount } from "@/lib/currency";
import { formatDateShort, formatDayShort } from "@/lib/dates";
import { dashboardLabel } from "@/lib/ledger/dashboard";
import { cn } from "@/lib/utils";
import type { PaymentRow } from "@/lib/ledger/dashboardPayments";

export function PaymentTable({
  rows,
  today,
  firstShortIndex = null,
}: {
  rows: PaymentRow[];
  today: string;
  firstShortIndex?: number | null;
}) {
  const money = useMoney();
  const { mask, hideAmounts } = useHideAmounts();
  const code = rows[0]?.currency;
  const single =
    code && rows.every((row) => row.currency === code) ? code : null;
  return (
    <Table
      containerClassName="rounded-none border-0"
      className="table-fixed text-sm"
    >
      <TableHeader className="bg-transparent">
        <TableRow className="text-muted-foreground text-xs">
          <TableHead className="w-1/4 font-medium">Due</TableHead>
          <TableHead className="font-medium">Payment</TableHead>
          <TableHead className="w-[32%] text-right font-medium">
            {single ?? "Amount"}
          </TableHead>
        </TableRow>
      </TableHeader>
      <StripedRows table>
        {rows.map(({ id, next_due_on: date, label, amount, currency }, i) => {
          const short = firstShortIndex !== null && i >= firstShortIndex;
          const sameYear = today.slice(0, 4) === date.slice(0, 4);
          return (
            <TableRow
              key={id + ":" + date}
              className={cn("wrap-anywhere", short && "text-destructive")}
            >
              <TableCell
                className={cn(
                  "py-3 text-xs",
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
              <TableCell className="py-3 text-right font-semibold tabular-nums">
                {amount == null || !currency
                  ? "Unknown"
                  : single
                    ? mask(formatAmount(amount, currency))
                    : money(amount, { currency })}
              </TableCell>
            </TableRow>
          );
        })}
      </StripedRows>
    </Table>
  );
}
