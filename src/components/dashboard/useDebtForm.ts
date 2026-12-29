import { ledgerChanged } from "@/lib/monthlyClient";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useDrawerStep } from "@/components/transactions/drawerStepContext";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useHeldSources } from "@/hooks/useHeldAccounts";
import { useSettings } from "@/hooks/useSettings";
import { accountAccepts } from "@/lib/accountCurrencies";
import {
  createDebt,
  recordDebtPayment,
  registerNextDebtDue,
} from "@/lib/actions/debts";
import {
  isSyncedSource,
  resolveSourceLabel,
  tabSourcesFrom,
} from "@/lib/constants/sources";
import {
  debtPaymentPreview,
  type DashboardDebt,
} from "@/lib/ledger/dashboardDebts";
export type DebtFormProps = { today: string; onSaved?: () => void } & (
  | { mode: "add"; debt?: undefined }
  | { mode: "pay" | "due"; debt: DashboardDebt }
);

export function useDebtForm({ mode, debt, today, onSaved }: DebtFormProps) {
  const step = useDrawerStep();
  const settings = useSettings();
  const labels = useAccountLabels();
  const held = useHeldSources();
  const allowed = useAccountCurrencies();
  const [currency, setCurrency] = useState(
    debt?.currency ?? settings.base_currency,
  );
  const [selected, setSource] = useState("");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState("");
  const [date, setDate] = useState(
    mode === "due" ? (debt.nextDue?.on ?? "") : mode === "pay" ? today : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef("");
  const sources = tabSourcesFrom(Object.keys(labels))
    .filter(
      (key) =>
        !isSyncedSource(key) &&
        !held.has(key) &&
        !settings.archived_sources.includes(key) &&
        accountAccepts(allowed[key], currency),
    )
    .map((value) => ({ value, label: resolveSourceLabel(value, labels) }));
  const source = sources.length === 1 ? sources[0].value : selected;
  const exceeds =
    mode === "pay" && debtPaymentPreview(debt, Number(amount)).exceeds;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const creditor = String(
      new FormData(event.currentTarget).get("creditor") ?? "",
    ).trim();
    if (mode === "add" && !creditor) return setError("Enter a creditor.");
    if ((amount || mode !== "add") && !(Number(amount) > 0))
      return setError("Enter a positive amount.");
    if (due && !date) return setError("Set a due date for this amount.");
    if (due && !(Number(due) > 0))
      return setError("Enter a positive payment amount.");
    if (exceeds) return;
    if (mode === "pay" && !source) return setError("Choose a payment account.");
    if (mode === "pay" && date > today)
      return setError("Payment date cannot be in the future.");
    setBusy(true);
    setError("");
    try {
      const requestId = (request.current ||= crypto.randomUUID());
      const result =
        mode === "add"
          ? await createDebt({
              requestId,
              creditor,
              currency,
              balance: amount ? Number(amount) : null,
              openedOn: today,
              nextDue: date
                ? { on: date, amount: due ? Number(due) : null }
                : null,
            })
          : mode === "pay"
            ? await recordDebtPayment({
                requestId,
                debtId: debt.id,
                principal: Number(amount),
                linkVersion: debt.linkVersion,
                currency,
                occurredOn: date,
                source,
              })
            : await registerNextDebtDue({
                debtId: debt.id,
                currency,
                on: date,
                amount: Number(amount),
              });
      if (!result.ok) return setError(result.error);
      if (mode === "pay") ledgerChanged();
      toast.success(
        mode === "pay"
          ? "Payment recorded"
          : mode === "add"
            ? "Debt added"
            : "Next payment saved",
      );
      if (onSaved) onSaved();
      else step?.pop();
    } catch {
      setError(
        "Could not confirm the save. Retry without changing the details.",
      );
    } finally {
      setBusy(false);
    }
  }
  return {
    currency,
    exceeds,
    setCurrency,
    source,
    setSource,
    sources,
    amount,
    setAmount,
    due,
    setDue,
    date,
    setDate,
    busy,
    error,
    submit,
    back: step?.pop,
  };
}
