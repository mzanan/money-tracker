import { useState } from "react";
import { useDrawerStep } from "@/components/transactions/drawerStepContext";
import { CorrectPayment } from "./correctPayment";
import { StripedRows } from "@/components/ui/stripedRows";
import { TextAction } from "@/components/ui/textAction";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useMoney } from "@/hooks/useMoney";
import { formatDateShort } from "@/lib/dates";
import type { DashboardDebt } from "@/lib/ledger/dashboardDebts";
import { useDebtText } from "./useDebtText";
import { SummaryRow } from "./summaryRow";

export function DebtProgress({
  debt,
  today,
  settled = false,
}: {
  debt: DashboardDebt;
  today: string;
  settled?: boolean;
}) {
  const { hideAmounts } = useHideAmounts();
  const money = useMoney();
  const describe = useDebtText(today);
  const { currency, starting, paid } = debt;
  const amount = (value: number) => money(value, { currency, precise: true });
  const text = describe(debt);
  const percent =
    starting && !hideAmounts ? Math.min(100, (100 * paid) / starting) : null;
  return (
    <div className="grid gap-3">
      {!settled && (
        <div>
          <h3 className="font-semibold">{text.name}</h3>
          <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
            {text.balance}
            {debt.balance !== null && (
              <span className="text-muted-foreground ml-2 text-sm font-normal tracking-normal">
                remaining
              </span>
            )}
          </p>
        </div>
      )}
      <div className="grid gap-2">
        <SummaryRow
          label="Starting balance"
          value={starting === null ? "Unknown" : amount(starting)}
        />
        <SummaryRow
          label={
            percent === null
              ? "Paid"
              : `Paid · ${percent > 0 && percent < 1 ? "<1" : percent > 99 && debt.balance !== 0 ? ">99" : Math.round(percent)}%`
          }
          value={amount(paid)}
        />
        {percent !== null && (
          <div
            aria-hidden
            className="bg-muted h-2 overflow-hidden rounded-full"
          >
            <div
              className="bg-primary h-full"
              style={{ width: percent + "%" }}
            />
          </div>
        )}
      </div>
      {!settled && (
        <div className="border-border border-t pt-3">
          <p className="text-muted-foreground text-xs">Next payment</p>
          <p className="mt-1 font-medium">{text.due}</p>
        </div>
      )}
    </div>
  );
}

export function PaymentHistory({ debt }: { debt: DashboardDebt }) {
  const money = useMoney();
  const step = useDrawerStep();
  const { hideAmounts } = useHideAmounts();
  const [all, setAll] = useState(false);
  const { history, currency } = debt;
  const limit = 3;
  if (!history.length)
    return (
      <p className="text-muted-foreground text-sm">No payments recorded yet.</p>
    );
  return (
    <div className="grid gap-2">
      <h4 className="font-semibold">Payment history</h4>
      <StripedRows>
        {(all ? history : history.slice(0, limit)).map((payment) => (
          <li key={payment.id} className="grid gap-1 py-2">
            <SummaryRow
              label={formatDateShort(payment.on)}
              value={money(payment.amount, { currency, precise: true })}
            />
            {payment.correction && !debt.reminderId && !hideAmounts && step && (
              <TextAction
                className="text-primary justify-self-end"
                aria-label={`Correct payment on ${formatDateShort(payment.on)}`}
                onClick={() =>
                  step.push({
                    key: payment.id,
                    content: (
                      <CorrectPayment
                        debt={debt}
                        payment={payment}
                        back={step.pop}
                      />
                    ),
                  })
                }
              >
                Correct amount
              </TextAction>
            )}
          </li>
        ))}
      </StripedRows>
      {debt.reminderId && (
        <p className="text-muted-foreground text-sm">
          Payment amounts are locked while this debt is linked to a reminder.
        </p>
      )}
      {history.length > limit && (
        <TextAction
          className="text-primary"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? "Show less" : `View all ${history.length} payments`}
        </TextAction>
      )}
    </div>
  );
}
