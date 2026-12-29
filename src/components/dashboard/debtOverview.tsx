import { useSeparatePayments } from "./useSeparatePayments";
import type { RecurringPayment } from "@/types/db";
import { DebtLink } from "./debtLink";
import { useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import { DashboardPanel } from "@/components/transactions/dashboardPanel";
import { useDrawerStep } from "@/components/transactions/drawerStepContext";
import { Button } from "@/components/ui/button";
import { DrawerCloseButton } from "@/components/ui/drawer";
import { useMoney } from "@/hooks/useMoney";
import {
  matchingReminders,
  summarizeDebts,
  type DashboardDebt,
} from "@/lib/ledger/dashboardDebts";
import { DebtForm } from "./debtForm";

import { DebtProgress, PaymentHistory } from "./debtProgress";
import { useDebtText } from "./useDebtText";

export function DebtOverview({
  debts,
  reminders,
  today,
}: {
  debts: DashboardDebt[] | null;
  reminders: RecurringPayment[];
  today: string;
}) {
  const [panel, setPanel] = useState<"list" | "add" | null>(null);
  const money = useMoney();
  const describe = useDebtText(today);
  const separate = useSeparatePayments();
  if (debts === null)
    return (
      <p role="alert" className="text-muted-foreground text-sm">
        Debt balances unavailable. Reload to try again.
      </p>
    );
  const { active, totals, next } = summarizeDebts(debts);
  const candidates = matchingReminders(active, reminders, separate);
  const needsReview = Array.from(candidates.values()).some((rows) =>
    rows.some((row) => !row.separate),
  );
  const first = next && describe(next);
  const settled = debts.filter(
    (debt) => debt.balance === 0 && debt.history.length > 0,
  );
  const total = !totals
    ? "Incomplete"
    : totals.length === 1
      ? money(totals[0][1], { currency: totals[0][0], precise: true })
      : totals.length + " currencies";
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() =>
          setPanel(active.length || settled.length ? "list" : "add")
        }
        className="border-border hover:text-primary flex w-full items-center gap-2 border-t pt-4 pb-2 text-left text-sm wrap-anywhere"
      >
        <span className="min-w-0 flex-1">
          <span className="font-semibold">Total debt</span>
          <span className="text-muted-foreground mt-1 block text-xs">
            {needsReview
              ? "Check for duplicate payments"
              : first
                ? first.name + " · " + first.due
                : active.length
                  ? "No due dates set"
                  : settled.length
                    ? "View payment history"
                    : "No outstanding debts recorded"}
          </span>
        </span>
        <span className="max-w-[46%] font-semibold tabular-nums">
          {active.length ? total : settled.length ? "Paid off" : "Add debt"}
        </span>
        <ChevronRightIcon
          className="text-muted-foreground size-4 shrink-0"
          aria-hidden
        />
      </button>
      <DashboardPanel
        stable
        title="Debts"
        open={panel !== null}
        onClose={() => setPanel(null)}
      >
        <DrawerCloseButton className="inline-flex" />
        {panel === "add" ? (
          <DebtForm mode="add" today={today} onSaved={() => setPanel("list")} />
        ) : (
          <DebtList
            candidates={candidates}
            settled={settled}
            active={active}
            today={today}
            totals={totals}
          />
        )}
      </DashboardPanel>
    </>
  );
}

function DebtList({
  candidates,
  settled,
  active,
  totals,
  today,
}: Omit<ReturnType<typeof summarizeDebts>, "next"> & {
  today: string;
  settled: DashboardDebt[];
  candidates: ReturnType<typeof matchingReminders>;
}) {
  const step = useDrawerStep();
  const money = useMoney();
  const describe = useDebtText(today);
  function show(mode: "add" | "pay" | "due", debt?: DashboardDebt) {
    if (mode !== "add" && !debt) return;
    step?.push({
      key: mode,
      content:
        mode === "add" ? (
          <DebtForm mode="add" today={today} />
        ) : (
          <DebtForm mode={mode} debt={debt!} today={today} />
        ),
    });
  }
  return (
    <>
      {totals && totals.length > 1 && (
        <p className="font-semibold wrap-anywhere">
          {totals
            .map(([currency, value]) =>
              money(value, { currency, precise: true }),
            )
            .join(" · ")}
        </p>
      )}
      {!totals && (
        <p className="text-muted-foreground text-sm">
          Some balances are unknown. A total is unavailable.
        </p>
      )}
      {!active.length && <p role="status">No outstanding debts.</p>}
      {active.map((debt) => {
        return (
          <div
            key={debt.id}
            className="border-border grid gap-3 border-b pb-4 text-sm wrap-anywhere"
          >
            <DebtProgress debt={debt} today={today} />
            <DebtLink debt={debt} candidates={candidates.get(debt.id)} />
            <div className="flex flex-wrap gap-2">
              <Button
                className="flex-1"
                size="xl"
                onClick={() => show("pay", debt)}
              >
                Record payment
              </Button>
              {debt.nextDue?.amount == null && (
                <Button
                  size="xl"
                  variant="ghost"
                  onClick={() => show("due", debt)}
                >
                  {debt.nextDue ? "Set amount" : "Set next payment"}
                </Button>
              )}
            </div>
            <PaymentHistory debt={debt} />
          </div>
        );
      })}
      {settled.map((debt) => (
        <details key={debt.id} className="border-border border-b pb-4 text-sm">
          <summary className="cursor-pointer py-2 font-semibold wrap-anywhere">
            {describe(debt).name} · Paid off
          </summary>
          <div className="grid gap-4 pt-2">
            <DebtProgress debt={debt} today={today} settled />
            <PaymentHistory debt={debt} />
          </div>
        </details>
      ))}
      <Button
        size="xl"
        variant="ghost"
        className="text-primary"
        onClick={() => show("add")}
      >
        Add debt
      </Button>
    </>
  );
}
