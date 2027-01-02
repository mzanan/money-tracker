"use client";

import { useState, type FormEvent } from "react";
import { AmountField } from "@/components/ui/amountCurrencyField";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { TextAction } from "@/components/ui/textAction";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useMoney } from "@/hooks/useMoney";
import { useServerAction } from "@/hooks/useServerAction";
import { recordDebtPayment } from "@/lib/actions/debts";
import { resolveSourceLabel } from "@/lib/constants/sources";
import { parseAmountInput, roundToScale, toInputDigits } from "@/lib/currency";
import { formatDateShort } from "@/lib/dates";
import type { DashboardDebt } from "@/lib/ledger/dashboardDebts";
import { SummaryRow } from "./summaryRow";

type Props = {
  debt: DashboardDebt;
  payment: DashboardDebt["history"][number];
  back: () => void;
};

function useCorrection({ debt, payment, back }: Props) {
  const { run, pending } = useServerAction();
  const [amount, setAmount] = useState(() =>
    toInputDigits(payment.amount, debt.currency),
  );
  const principal = parseAmountInput(amount);
  const balance =
    debt.balance === null || principal === null
      ? null
      : roundToScale(debt.balance + payment.amount - principal, debt.currency);
  const excess = balance !== null && balance < 0;
  const disabled =
    pending || !principal || excess || principal === payment.amount;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const correction = payment.correction;
    if (disabled || !principal || !correction || debt.reminderId) return;
    run(
      () =>
        recordDebtPayment({
          ...correction,
          replacesEntryId: payment.id,
          expectedBalance: debt.balance,
          debtId: debt.id,
          principal,
          currency: debt.currency,
          occurredOn: payment.on,
        }),
      { success: "Payment corrected", onSuccess: back },
    );
  }
  return { amount, setAmount, balance, excess, pending, disabled, submit };
}

export function CorrectPayment(props: Props) {
  const { debt, payment, back } = props;
  const f = useCorrection(props);
  const money = useMoney();
  const labels = useAccountLabels();
  const { currency } = debt;
  if (!payment.correction) return null;
  return (
    <form
      onSubmit={f.submit}
      className="grid min-w-0 gap-4 pb-6 text-sm wrap-anywhere"
    >
      <TextAction
        className="text-primary w-fit"
        disabled={f.pending}
        onClick={back}
      >
        Back to debts
      </TextAction>
      <Heading>Correct payment</Heading>
      <p>
        {debt.creditor} ·{" "}
        {resolveSourceLabel(payment.correction.source, labels)} ·{" "}
        {formatDateShort(payment.on)}
      </p>
      <SummaryRow
        label="Original payment"
        value={money(payment.amount, { currency, precise: true })}
      />
      <AmountField
        id="correct-principal"
        label={`Corrected principal (${currency})`}
        value={f.amount}
        onChange={f.setAmount}
        currency={currency}
        disabled={f.pending}
      />
      <p className="text-muted-foreground">
        Enter the full amount you paid. This replaces the original payment.
      </p>
      {f.excess ? (
        <p role="alert" className="text-destructive">
          Payment exceeds the outstanding balance.
        </p>
      ) : (
        f.balance !== null && (
          <SummaryRow
            label="Balance after correction"
            value={money(f.balance, { currency, precise: true })}
          />
        )
      )}
      <Button size="xl" type="submit" disabled={f.disabled}>
        {f.pending ? "Saving…" : "Save correction"}
      </Button>
    </form>
  );
}
