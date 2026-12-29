import { useState, type FormEvent } from "react";
import { useDrawerStep } from "@/components/transactions/drawerStepContext";
import { useSettings } from "@/hooks/useSettings";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useHeldSources } from "@/hooks/useHeldAccounts";
import { useServerAction } from "@/hooks/useServerAction";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { resolveSourceLabel, tabSourcesFrom } from "@/lib/constants/sources";
import { updateEmergencyFund } from "@/lib/actions/emergencyFund";
import { accountAccepts } from "@/lib/accountCurrencies";
import type { DashboardFund } from "@/lib/ledger/emergencyFund";

export type FundFormProps = {
  kind: "reserve" | "monthly";
  fund: DashboardFund;
  sources: string[];
  account?: DashboardFund["accounts"][number];
};

export function useFundForm({ kind, fund, sources, account }: FundFormProps) {
  const step = useDrawerStep();
  const { pending, run } = useServerAction();
  const labels = useAccountLabels();
  const held = useHeldSources();
  const allowed = useAccountCurrencies();
  const settings = useSettings();
  const { hideAmounts } = useHideAmounts();
  const monthly = kind === "monthly";
  const original = monthly ? fund.manual?.amount : account?.target;
  const [amount, setAmount] = useState(
    original == null || hideAmounts ? "" : String(original),
  );
  const [currency, setCurrency] = useState(
    (monthly ? fund.manual?.currency : account?.currency) ?? fund.currency,
  );
  const [selected, setSelected] = useState("");
  const choices = tabSourcesFrom(sources)
    .filter(
      (key) =>
        !held.has(key) &&
        !settings.archived_sources.includes(key) &&
        accountAccepts(allowed[key], currency) &&
        !fund.accounts.some((a) => a.currency === currency && a.source === key),
    )
    .map((value) => ({ value, label: resolveSourceLabel(value, labels) }));
  const source =
    account?.source ?? (choices.length === 1 ? choices[0].value : selected);
  const value = Number(amount);
  const canSave =
    !pending &&
    !!amount &&
    Number.isFinite(value) &&
    (monthly ? value >= 0 : !!source && value > 0);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSave) save(value);
  }
  function save(value: number | null) {
    run(
      () =>
        updateEmergencyFund(
          monthly
            ? { kind: "monthly", currency, amount: value }
            : { kind: "reserve", source, currency, amount: value },
        ),
      {
        success: "Emergency fund updated",
        onSuccess: step?.pop,
        confirm:
          value === null && !monthly
            ? "Remove this reserve? The money will be available for spending."
            : value === null && fund.estimatedMonthly === null
              ? "Remove your estimate? Coverage will be unknown until three complete months of spending are available."
              : undefined,
      },
    );
  }

  function changeCurrency(value: string) {
    setCurrency(value);
    setSelected("");
    setAmount("");
  }
  const accountName = resolveSourceLabel(source, labels);
  return {
    step,
    pending,
    monthly,
    original,
    amount,
    setAmount,
    currency,
    currencies: settings.currencies,
    choices,
    source,
    setSelected,
    clear: () => save(null),
    submit,
    canSave,
    changeCurrency,
    accountName,
  };
}
