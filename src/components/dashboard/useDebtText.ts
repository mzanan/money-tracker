import { useMoney } from "@/hooks/useMoney";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { formatDateShort } from "@/lib/dates";
import { dashboardLabel } from "@/lib/ledger/dashboard";
import type { DashboardDebt } from "@/lib/ledger/dashboardDebts";

export function useDebtText(today: string) {
  const money = useMoney();
  const { hideAmounts } = useHideAmounts();
  return (debt: DashboardDebt) => {
    const { currency, balance, nextDue } = debt;
    const amount = (n: number) => money(n, { currency, precise: true });
    const when =
      nextDue &&
      (nextDue.on === today
        ? "Due today"
        : (nextDue.on < today ? "Overdue · " : "Due ") +
          formatDateShort(nextDue.on));
    return {
      name: dashboardLabel(debt.creditor, hideAmounts),
      balance: balance === null ? "Balance unknown" : amount(balance),
      due: nextDue
        ? when +
          " · " +
          (nextDue.amount === null ? "Amount unknown" : amount(nextDue.amount))
        : "No due date set",
    };
  };
}
