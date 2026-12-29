import { Button } from "@/components/ui/button";
import { TextAction } from "@/components/ui/textAction";
import { Label } from "@/components/ui/label";
import { LabeledSelect } from "@/components/ui/labeledSelect";
import { AmountInput } from "@/components/ui/amountInput";
import { CurrencySelect } from "@/components/ui/currencySelect";
import { useFundForm, type FundFormProps } from "./useFundForm";

export function FundForm(props: FundFormProps) {
  const { account } = props;
  const {
    step,
    pending,
    monthly,
    original,
    amount,
    setAmount,
    currency,
    currencies,
    choices,
    source,
    setSelected,
    clear,
    submit,
    canSave,
    changeCurrency,
    accountName,
  } = useFundForm(props);
  return (
    <form className="grid gap-4 pb-6 text-sm" onSubmit={submit}>
      <TextAction
        className="text-primary"
        disabled={pending}
        onClick={step?.pop}
      >
        Back to fund
      </TextAction>
      <h3 className="text-lg font-semibold">
        {monthly
          ? "Monthly spending estimate"
          : account
            ? "Edit reserve"
            : "Set reserve"}
      </h3>
      {!account && !monthly && (
        <CurrencySelect
          ariaLabel="Reserve currency"
          currencies={currencies}
          value={currency}
          onValueChange={changeCurrency}
        />
      )}
      {!monthly &&
        (account || choices.length === 1 ? (
          <p>Account · {accountName}</p>
        ) : choices.length ? (
          <LabeledSelect
            label="Account"
            placeholder="Choose account"
            options={choices}
            value={source}
            onChange={setSelected}
          />
        ) : (
          <p>No other eligible accounts for {currency}.</p>
        ))}
      <Label htmlFor="fund-amount">
        {monthly ? "Monthly expenses" : "Reserve target"} ({currency})
      </Label>
      <AmountInput
        id="fund-amount"
        currency={currency}
        value={amount}
        onChange={setAmount}
        required
      />
      {!monthly && (
        <p className="text-muted-foreground">
          If the balance drops below your target, new deposits refill the
          reserve first.
        </p>
      )}
      <Button size="xl" type="submit" disabled={!canSave}>
        {monthly ? "Save estimate" : "Save reserve"}
      </Button>
      {original != null && (
        <TextAction disabled={pending} onClick={clear}>
          {monthly
            ? props.fund.estimatedMonthly === null
              ? "Remove estimate"
              : "Use automatic estimate"
            : "Remove reserve"}
        </TextAction>
      )}
    </form>
  );
}
