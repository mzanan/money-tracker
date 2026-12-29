"use client";

import { useState } from "react";
import { toast } from "sonner";

import { AmountField } from "@/components/ui/amountCurrencyField";
import { submitWithAmounts } from "@/components/ui/submitWithAmounts";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/dateField";
import { Label } from "@/components/ui/label";
import { StepShell } from "@/components/ui/stepShell";
import { useServerAction } from "@/hooks/useServerAction";
import { recordDebtPayment } from "@/lib/actions/debts";
import type { ReminderPayOptions } from "@/lib/actions/reminders";
import { parseAndRoundAmount, toInputDigits } from "@/lib/currency";
import type { RecurringPayment } from "@/types/db";
import { AccountSelect } from "./accountSelect";
import { useAccountOptions } from "./useAccountOptions";

export function PayDebtPanel({
  payment,
  reminder,
  day,
  close,
}: {
  payment: NonNullable<ReminderPayOptions["debtPayment"]>;
  reminder: RecurringPayment;
  day: string;
  close: () => void;
}) {
  const { debtId, linkVersion, amount, currency } = payment;
  const [principal, setPrincipal] = useState(() =>
    toInputDigits(amount, currency),
  );
  const [date, setDate] = useState(day);
  const [source, setSource] = useState("");
  const sources = useAccountOptions("", true, (options) =>
    setSource(
      reminder.source && options.includes(reminder.source)
        ? reminder.source
        : "",
    ),
  );
  const { run, pending } = useServerAction();
  const [requestId] = useState(() => crypto.randomUUID());

  function submit() {
    const parsed = parseAndRoundAmount(principal, currency);
    if (!parsed.ok) {
      toast.error(parsed.error);
      return;
    }
    run(
      () =>
        recordDebtPayment({
          debtId,
          linkVersion,
          requestId,
          currency,
          principal: parsed.amount,
          occurredOn: date,
          source,
        }),
      { success: "Debt payment recorded", onSuccess: close },
    );
  }

  return (
    <StepShell
      title={`Pay ${reminder.label}`}
      onBack={close}
      backAriaLabel="Back to calendar"
      insetClassName="-mx-5 px-5"
      footerClassName="bg-card border-transparent"
      footer={
        <Button
          onClick={submitWithAmounts(submit)}
          disabled={pending || !source}
        >
          Record debt payment
        </Button>
      }
    >
      <div className="grid gap-4">
        <AmountField
          id="debt-payment"
          label={`Principal (${currency})`}
          currency={currency}
          value={principal}
          onChange={setPrincipal}
        />
        <div className="grid gap-1.5">
          <Label htmlFor="debt-source">Account</Label>
          <AccountSelect
            id="debt-source"
            sources={sources}
            value={source}
            onValueChange={setSource}
          />
        </div>
        <DateField
          id="debt-date"
          label="Payment date"
          value={date}
          onChange={setDate}
          variant="default"
        />
      </div>
    </StepShell>
  );
}
