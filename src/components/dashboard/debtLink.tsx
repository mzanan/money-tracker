import { useMoney } from "@/hooks/useMoney";
import { setSeparate } from "./useSeparatePayments";
import { TextAction } from "@/components/ui/textAction";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useServerAction } from "@/hooks/useServerAction";
import { linkDebtReminder, unlinkDebtReminder } from "@/lib/actions/debts";
import { dashboardLabel } from "@/lib/ledger/dashboard";
import type { DashboardDebt } from "@/lib/ledger/dashboardDebts";
import { pairKey, type Match } from "@/lib/ledger/dashboardDebts";

export function DebtLink({
  debt,
  candidates,
}: {
  debt: DashboardDebt;
  candidates?: Match[];
}) {
  const money = useMoney();
  const { run, pending } = useServerAction();
  const { hideAmounts } = useHideAmounts();
  const { reminderId, linkVersion } = debt;
  if (reminderId)
    return (
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <span className="text-muted-foreground text-xs">
          Linked to reminder
        </span>
        {linkVersion && (
          <TextAction
            disabled={pending}
            onClick={() =>
              run(
                () =>
                  unlinkDebtReminder({
                    debtId: debt.id,
                    reminderId,
                    linkVersion,
                    confirmed: true,
                  }),
                {
                  confirm: `Unlink the reminder from “${dashboardLabel(debt.creditor, hideAmounts)}”? The reminder and installment will count separately. Future reminders will keep the current amount until you edit it in Calendar. Past payments won’t change.`,
                  success: "Reminder unlinked",
                  onSuccess: () =>
                    setSeparate(pairKey(debt.id, reminderId), true),
                },
              )
            }
          >
            Unlink reminder
          </TextAction>
        )}
      </div>
    );
  const due = debt.nextDue;
  if (!candidates || due?.amount == null) return null;
  const amount = due.amount;
  const name = dashboardLabel(debt.creditor, hideAmounts);
  const payment = money(amount, { currency: debt.currency, precise: true });
  return (
    <div className="grid gap-2 text-sm">
      {candidates.map((r) => {
        const label = dashboardLabel(r.label, hideAmounts);
        if (r.separate)
          return (
            <div
              key={r.id}
              className="text-muted-foreground flex items-center justify-between gap-2"
            >
              <span>“{label}” counts separately</span>
              <TextAction
                disabled={pending}
                onClick={() => setSeparate(r.pair, false)}
              >
                Review again
              </TextAction>
            </div>
          );
        return (
          <div
            key={r.id}
            role="group"
            aria-label={label}
            className="bg-muted px-3 pt-3"
          >
            <p>
              Is “{label}” a reminder for your {payment} payment on “{name}”?
            </p>
            <div className="flex flex-wrap gap-x-5">
              <TextAction
                className="text-primary"
                disabled={pending}
                onClick={() =>
                  run(
                    () =>
                      linkDebtReminder({
                        debtId: debt.id,
                        reminderId: r.id,
                        currency: debt.currency,
                        on: due.on,
                        amount,
                        confirmed: true,
                      }),
                    {
                      confirm: `Link “${label}” to “${name}”? This payment will count once. Future payments will update the reminder.`,
                      success: "Reminder linked",
                    },
                  )
                }
              >
                Link reminder
              </TextAction>
              <TextAction
                disabled={pending}
                onClick={() => setSeparate(r.pair, true)}
              >
                Different payments
              </TextAction>
            </div>
          </div>
        );
      })}
    </div>
  );
}
