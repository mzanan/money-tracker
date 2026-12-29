import { useMoney } from "@/hooks/useMoney";
import {
  debtPaymentPreview,
  type DashboardDebt,
} from "@/lib/ledger/dashboardDebts";
import { SummaryRow } from "./summaryRow";
import { useDebtText } from "./useDebtText";

export function DebtDetails({
  debt,
  today,
  paid = 0,
}: {
  debt: DashboardDebt;
  today: string;
  paid?: number;
}) {
  const describe = useDebtText(today);
  const money = useMoney();
  const text = describe(debt);
  const { exceeds, remaining } = debtPaymentPreview(debt, paid);
  const { balance, currency } = debt;
  return (
    <div className="grid gap-1 text-sm wrap-anywhere">
      <SummaryRow label={text.name} value={text.balance} />
      <span className="text-muted-foreground">{text.due}</span>
      {balance !== null && (
        <div aria-live="polite">
          {exceeds ? (
            <span className="text-destructive">
              Payment exceeds the outstanding balance.
            </span>
          ) : (
            remaining !== null && (
              <SummaryRow
                label="Balance after payment"
                value={money(remaining, { currency, precise: true })}
              />
            )
          )}
        </div>
      )}
    </div>
  );
}
