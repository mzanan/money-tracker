"use client";
import { useId } from "react";
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  BanknoteIcon,
  LandmarkIcon,
  Loader2Icon,
} from "lucide-react";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useNumberFormat } from "@/hooks/useNumberFormat";
import { AmountField } from "@/components/ui/amountCurrencyField";
import type { FeePayer } from "@/lib/transfer";
import { RATE_DECIMALS } from "@/lib/withdrawal";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/dateField";
import { Input } from "@/components/ui/input";
import { SwitchRow } from "@/components/ui/switchRow";
import { MANUAL_SOURCE, resolveSourceLabel } from "@/lib/constants/sources";
import { formatAmount, formatMoney, toInputDigits } from "@/lib/currency";
import { MoveFeeField } from "./moveFeeField";
import { AccountSelect } from "./accountSelect";
import { HeroAmountField } from "./heroAmountField";
import { TransferCreditFields } from "./transferCreditFields";
import { TransferFeeFields } from "./transferFeeFields";
import { useMoneyMove, type MoveProps } from "./useMoneyMove";
import styles from "./quickAddForm.module.css";

function AccountEnd({
  id,
  label,
  source,
  sources,
  change,
  compact,
}: {
  id: string;
  label: string;
  source: string;
  sources: string[];
  change: (s: string) => void;
  compact: boolean;
}) {
  const labels = useAccountLabels();
  const Icon = source === MANUAL_SOURCE ? BanknoteIcon : LandmarkIcon;
  return (
    <div className="mb-1 flex min-h-10 min-w-0 items-center gap-2">
      <span
        className={
          source === MANUAL_SOURCE
            ? "bg-income/10 text-income rounded-xl p-2"
            : "bg-primary/10 text-primary rounded-xl p-2"
        }
      >
        <Icon className="size-4" />
      </span>
      <label className="text-muted-foreground text-sm" htmlFor={id}>
        {label}
      </label>
      <div
        className={`${compact ? "[&_button]:pl-0" : "ml-auto text-right"} min-w-0 font-semibold wrap-anywhere [&_[data-slot=select-value]]:block! [&_[data-slot=select-value]]:text-left [&_button]:h-auto! [&_button]:min-h-11 [&_button]:max-w-full [&_button]:whitespace-normal`}
      >
        {sources.length === 1 && source ? (
          resolveSourceLabel(source, labels)
        ) : (
          <AccountSelect
            key={JSON.stringify(sources)}
            variant={compact ? "ghost" : "default"}
            sources={sources}
            id={id}
            value={source}
            onValueChange={(next) => {
              if (sources.includes(next)) change(next);
            }}
          />
        )}
      </div>
    </div>
  );
}

export function MoveMoneyForm(props: MoveProps) {
  const m = useMoneyMove(props);
  const id = useId();
  const labels = useAccountLabels();
  const { display, formatEdit, money } = useNumberFormat();
  const { mask } = useHideAmounts();
  const { total, credit, charges, error } = m.quote;
  const expected =
    m.rate && total
      ? formatEdit(toInputDigits(total, m.currency))
      : m.same && credit != null
        ? charges?.origin || charges?.destination
          ? display(formatAmount(credit, m.target, { precise: true }))
          : formatEdit(m.sent)
        : null;
  const costs = m.costs
    .map(({ amount, currency }) => money(amount, currency, { precise: true }))
    .join(" + ");
  const fee = (payer: FeePayer) =>
    !m.atm && (
      <MoveFeeField
        id={id + "-fee-" + payer}
        payer={payer}
        currency={payer === "origin" ? m.currency : m.target}
        fees={m.fees}
        onChange={m.setFees}
        onAdd={m.addFee}
      />
    );
  const balance = (
    known: boolean,
    n: number,
    after: number | null,
    code: string,
  ) => (
    <p className="text-muted-foreground mt-1 text-xs wrap-anywhere tabular-nums">
      {known ? "Balance" : "Activity"} {mask(formatMoney(n, code))}
      {after != null && <> → {mask(formatMoney(after, code))}</>}
    </p>
  );
  const summary = (
    <div
      className="bg-primary/10 rounded-[var(--radius)] p-3 text-sm wrap-anywhere"
      aria-live="polite"
    >
      {error ? (
        <p className={m.sent ? "text-destructive" : "text-muted-foreground"}>
          {m.quote.expectedFees != null
            ? `Fees must add up to ${money(m.quote.expectedFees, m.currency, { precise: true })}.`
            : !m.sent && m.automatic
              ? "Enter what arrived. Only the fee counts as spending."
              : error}
        </p>
      ) : m.asExpense ? (
        <p>Full debit counted as spending. Cash stays unchanged.</p>
      ) : costs ? (
        <p className="flex flex-wrap justify-between gap-1">
          Fee counted as spending{" "}
          <strong className="text-primary">{costs}</strong>
        </p>
      ) : (
        <p>No fee. Nothing added to spending.</p>
      )}
      {m.from && !m.fromKnown && (
        <p className="text-muted-foreground mt-1 text-xs">
          No starting balance set for {resolveSourceLabel(m.from, labels)}.
        </p>
      )}
      {m.below && (
        <p className="text-destructive mt-1">
          {resolveSourceLabel(m.from, labels)} would go below zero. Check the
          direction.
        </p>
      )}
    </div>
  );
  return (
    <form
      onSubmit={m.submit}
      className={styles.entryForm + " grid min-w-0 gap-2 pt-1 *:min-w-0"}
    >
      <div>
        <HeroAmountField
          id={id + "-sent"}
          label={
            m.atm
              ? "Total debited, including fees"
              : "Total sent, including fees"
          }
          value={m.sent}
          placeholder={m.rate ? (expected ?? "0") : undefined}
          onChange={m.setSent}
          currency={m.currency}
          currencies={m.originCodes}
          onCurrencyChange={m.changeCurrency}
          currencyLabel="Sent currency"
          currencyFirst={!m.atm}
          footer={
            <>
              {fee("origin")}
              {m.from &&
                balance(m.fromKnown, m.fromBalance, m.fromAfter, m.currency)}
            </>
          }
          autoFocus={!!m.from}
        >
          <AccountEnd
            compact={!m.atm}
            id={id + "-from"}
            label="From"
            source={m.from}
            sources={m.origins}
            change={m.changeOrigin}
          />
        </HeroAmountField>

        <div className="relative z-10 flex h-5 items-center justify-center">
          <span className="bg-popover rounded-full p-0.5">
            <ArrowDownIcon className="bg-primary/10 text-primary size-8 rounded-full p-1.5" />
          </span>
        </div>
        {!m.pending && !m.atmFeeMode ? (
          <HeroAmountField
            id={id + "-received"}
            label={m.atm ? "Cash received" : "Amount received"}
            value={m.received}
            onChange={m.setReceived}
            currency={m.target}
            currencies={m.targetCodes}
            onCurrencyChange={m.changeTarget}
            currencyLabel="Received currency"
            currencyFirst={!m.atm}
            footer={
              <>
                {fee("destination")}
                {m.to &&
                  !m.asExpense &&
                  balance(m.toKnown, m.toBalance, m.toAfter, m.target)}
              </>
            }
            placeholder={m.same ? (expected ?? "0") : undefined}
          >
            <AccountEnd
              compact={!m.atm}
              id={id + "-to"}
              label="To"
              source={m.to}
              sources={m.destinations}
              change={m.changeDestination}
            />
          </HeroAmountField>
        ) : (
          <div className="bg-card rounded-[var(--radius)] border p-4">
            <AccountEnd
              compact={!m.atm}
              id={id + "-to"}
              label="To"
              source={m.to}
              sources={m.destinations}
              change={m.changeDestination}
            />
            {m.pending
              ? "Not received yet"
              : credit != null && (
                  <p>
                    Received <strong>{money(credit, m.target)}</strong>
                  </p>
                )}
            {m.pending &&
              m.fees.some((f) => f.payer === "destination") &&
              fee("destination")}
            {!m.pending &&
              m.to &&
              !m.asExpense &&
              balance(m.toKnown, m.toBalance, m.toAfter, m.target)}
          </div>
        )}
      </div>
      {!m.atm && summary}
      <div className="flex flex-wrap items-center justify-between">
        {!m.atm && (
          <Button
            type="button"
            variant="link"
            disabled={!m.canSwap}
            onClick={m.swap}
            className="h-11 px-0"
          >
            <ArrowUpDownIcon />
            Swap accounts
          </Button>
        )}
        {m.atm && m.same && (
          <Button
            type="button"
            variant="link"
            className="h-11 px-0"
            disabled={!m.canToggleFees}
            onClick={m.toggleFees}
          >
            {m.automatic ? "Enter ATM fees" : "Enter amount received"}
          </Button>
        )}
      </div>
      {m.atm && !m.automatic && (
        <TransferFeeFields
          idPrefix={id}
          fees={m.fees}
          onChange={m.setFees}
          sourceCurrency={m.currency}
          destinationCurrency={m.target}
          allowExtraCharge
          originOnly
        />
      )}
      <details>
        <summary className="text-muted-foreground cursor-pointer py-2 text-sm">
          {m.atm
            ? "Date & withdrawal options"
            : "Dates, pending transfer & notes"}
        </summary>
        <div
          className={`grid gap-3 py-3 ${m.atm ? "" : styles.transferDetails}`}
        >
          {m.atm && !m.same && (
            <AmountField
              id={id + "-rate"}
              label={"Rate (1 " + m.currency + " in " + m.target + ")"}
              value={m.rate}
              onChange={m.setRate}
              decimals={RATE_DECIMALS}
              disabled={!!m.sent}
            />
          )}
          <DateField
            label="Date"
            id={id + "-date"}
            value={m.date}
            onChange={m.setDate}
          />
          {m.atm ? (
            <SwitchRow
              id={id + "-expense"}
              label="Record as an expense"
              checked={m.asExpense}
              onCheckedChange={m.setExpense}
            />
          ) : (
            <TransferCreditFields
              idPrefix={id}
              notReceived={m.pending}
              onNotReceivedChange={m.changePending}
              creditedOn={m.creditedOn}
              onCreditedOnChange={m.setCreditDate}
              sentOn={m.date}
            />
          )}
          {(!m.atm || m.asExpense) && (
            <>
              <DateField
                type="time"
                required={false}
                label="Time"
                id={id + "-time"}
                value={m.time.time}
                onChange={m.time.setTime}
              />
              <Input
                aria-label="Description"
                placeholder="Description"
                maxLength={120}
                value={m.note}
                onChange={(e) => m.setNote(e.target.value)}
              />
              <Input
                aria-label="Tags"
                placeholder="Tags"
                maxLength={120}
                value={m.tags}
                onChange={(e) => m.setTags(e.target.value)}
              />
            </>
          )}
        </div>
      </details>
      <div className="bg-popover sticky bottom-0 z-10 grid gap-2 pt-2 pb-4">
        {m.atm && summary}
        <Button
          disabled={!m.ready || m.saving}
          size="xl"
          className="w-full"
          type="submit"
          onMouseDown={(event) => event.preventDefault()}
        >
          {m.saving && <Loader2Icon className="animate-spin" />}
          {m.asExpense
            ? "Save expense"
            : m.atm
              ? "Save withdrawal"
              : m.pending
                ? "Save pending transfer"
                : "Save transfer"}
        </Button>
      </div>
    </form>
  );
}
