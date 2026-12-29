import { AmountInput } from "@/components/ui/amountInput";
import { Button } from "@/components/ui/button";
import { CurrencySelect } from "@/components/ui/currencySelect";
import { DateField } from "@/components/ui/dateField";
import { Heading } from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LabeledSelect } from "@/components/ui/labeledSelect";
import { TextAction } from "@/components/ui/textAction";
import { DebtDetails } from "./debtDetails";
import { CURRENCY_CODES } from "@/lib/constants/currencies";
import { useDebtForm, type DebtFormProps } from "./useDebtForm";

export function DebtForm(props: DebtFormProps) {
  const { mode, debt } = props;
  const f = useDebtForm(props);

  const title =
    mode === "pay"
      ? "Record payment"
      : mode === "due"
        ? "Set next payment"
        : "Add debt";
  return (
    <form
      onSubmit={f.submit}
      className="grid min-w-0 gap-4 pb-6 text-sm wrap-anywhere"
    >
      {!props.onSaved && (
        <TextAction
          className="text-primary w-fit"
          disabled={f.busy}
          onClick={f.back}
        >
          Back to debts
        </TextAction>
      )}
      <Heading>{title}</Heading>
      <fieldset disabled={f.busy} className="grid min-w-0 gap-3">
        {debt ? (
          <DebtDetails
            debt={debt}
            today={props.today}
            paid={mode === "pay" ? Number(f.amount) : 0}
          />
        ) : (
          <>
            <Label htmlFor="debt-name">Who do you owe?</Label>
            <Input id="debt-name" name="creditor" maxLength={120} required />
            <CurrencySelect
              ariaLabel="Debt currency"
              value={f.currency}
              currencies={[...CURRENCY_CODES]}
              onValueChange={(code) => {
                f.setCurrency(code);
                f.setAmount("");
                f.setDue("");
              }}
            />
          </>
        )}
        {mode === "pay" &&
          (f.sources.length === 1 ? (
            <p>Pay from · {f.sources[0].label}</p>
          ) : f.sources.length === 0 ? (
            <p role="alert">No available account accepts {f.currency}.</p>
          ) : (
            <LabeledSelect
              label="Pay from"
              placeholder="Choose account"
              options={f.sources}
              value={f.source}
              onChange={f.setSource}
            />
          ))}
        <Label htmlFor="debt-amount">
          {mode === "add"
            ? "Outstanding balance (leave blank if unknown)"
            : mode === "pay"
              ? "Principal paid (" + f.currency + ")"
              : "Amount due"}
        </Label>
        <AmountInput
          id="debt-amount"
          currency={f.currency}
          value={f.amount}
          onChange={f.setAmount}
          required={mode !== "add"}
        />
        {mode === "pay" && (
          <p className="text-muted-foreground text-xs">
            Exclude interest and fees. Record those as separate expenses.
          </p>
        )}
        <DateField
          id="debt-date"
          label={
            mode === "pay"
              ? "Payment date"
              : mode === "add"
                ? "Next due date (optional)"
                : "Due date"
          }
          value={f.date}
          onChange={(value) => {
            f.setDate(value);
            if (!value) f.setDue("");
          }}
          disabled={mode === "due" && !!debt.nextDue}
          required={mode !== "add"}
        />
        {mode === "add" && f.date && (
          <>
            <Label htmlFor="debt-due">Next payment (optional)</Label>
            <AmountInput
              id="debt-due"
              currency={f.currency}
              value={f.due}
              onChange={f.setDue}
            />
          </>
        )}
      </fieldset>
      {f.error && (
        <p role="alert" className="text-destructive">
          {f.error}
        </p>
      )}
      <Button
        size="xl"
        type="submit"
        disabled={
          f.busy ||
          (mode === "pay" &&
            (!f.sources.length ||
              (debt.balance !== null && Number(f.amount) > debt.balance)))
        }
      >
        {f.busy ? "Saving…" : mode === "pay" ? "Save payment" : title}
      </Button>
    </form>
  );
}
