"use client";

import { Loader2Icon, PlusIcon } from "lucide-react";

import {
  AmountCurrencyField,
  AmountField,
} from "@/components/ui/amountCurrencyField";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/ui/formSection";
import { RateEstimate } from "@/components/ui/rateEstimate";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SwitchRow } from "@/components/ui/switchRow";

import { RepeatFields } from "@/components/reminders/repeatFields";

import { AccountSelect } from "./accountSelect";
import { EntrySuggestionList } from "./entrySuggestionList";
import { ENTRY_AMOUNT_LABELS, type EntryType } from "@/lib/entryTypes";

import { EntryTypeTabs } from "./entryTypeTabs";
import { HeroAmountField } from "./heroAmountField";
import { DateField } from "@/components/ui/dateField";
import { withdrawalAvailableFor } from "@/lib/constants/sources";
import { TransferCreditFields } from "./transferCreditFields";
import { TransferFeeSection } from "./transferFeeSection";
import { useQuickAddForm } from "./useQuickAddForm";
import styles from "./quickAddForm.module.css";

interface Props {
  recentTags: string[];
  source: string;
  onAdded?: () => void;
  autoFocusAmount?: boolean;
  accountOptions?: string[];
  onSourceChange?: (source: string) => void;
  initialEntryType?: EntryType;
}

export function QuickAddForm({
  recentTags,
  source,
  onAdded,
  autoFocusAmount = false,
  accountOptions = [],
  onSourceChange,
  initialEntryType,
}: Props) {
  const {
    entryType,
    setEntryType,
    entryTypes,
    amount,
    setAmount,
    currency,
    setCurrency,
    currencies,
    preview,
    ratesStale,
    transferActive,
    transferSources,
    transferDestination,
    setTransferDestination,
    transferFees,
    setTransferFees,
    receivedAmount,
    setReceivedAmount,
    transferNotReceived,
    setTransferNotReceived,
    transferCreditedOn,
    setTransferCreditedOn,
    receivedCurrency,
    transferReceivedRequired,
    setReceivedCurrency,
    destinationCurrency,
    transferPreview,
    withdrawalActive,
    withdrawalTotal,
    setWithdrawalTotal,
    withdrawalFee,
    setWithdrawalFee,
    chargedCurrency,
    setChargedCurrency,
    description,
    setDescription,
    suggestions,
    applySuggestion,
    descriptionHandlers,
    tagsId,
    formId,
    tagsInput,
    setTagsInput,
    fee,
    setFee,
    feeAvailable,
    sourceLabel,
    submitDisabled,
    showPreview,
    repeat,
    setRepeat,
    repeatAvailable,
    repeatActive,
    repeatFrequency,
    setRepeatFrequency,
    repeatInterval,
    setRepeatInterval,
    date,
    setDate,
    time,
    setTime,
    pending,
    handleSubmit,
  } = useQuickAddForm({
    source,
    onAdded,
    initialEntryType,
  });

  const withdrawalSources = accountOptions.filter(withdrawalAvailableFor);
  const canSwitchToBank =
    onSourceChange &&
    withdrawalSources.length > 0 &&
    !withdrawalAvailableFor(source);
  const accountPicker =
    accountOptions.length > 1 && onSourceChange ? (
      <AccountSelect
        id={`${formId}-account`}
        sources={
          entryType === "withdrawal" ? withdrawalSources : accountOptions
        }
        value={source}
        onValueChange={onSourceChange}
        variant="filled"
      />
    ) : (
      <Input
        id={`${formId}-account`}
        variant="filled"
        readOnly
        value={sourceLabel}
      />
    );

  return (
    <form
      id={formId}
      onSubmit={handleSubmit}
      className={`${styles.entryForm} grid gap-6`}
    >
      <EntryTypeTabs
        value={entryType}
        options={canSwitchToBank ? [...entryTypes, "withdrawal"] : entryTypes}
        onChange={(next) => {
          if (next === "withdrawal" && canSwitchToBank)
            onSourceChange(withdrawalSources[0]);
          setEntryType(next);
        }}
      />

      <div className="grid gap-3">
        <div className="grid gap-1.5">
          <HeroAmountField
            label={ENTRY_AMOUNT_LABELS[entryType]}
            id={`${formId}-amount`}
            value={amount}
            onChange={setAmount}
            currency={currency}
            currencies={currencies}
            onCurrencyChange={setCurrency}
            autoFocus={autoFocusAmount}
          />
          {showPreview && (
            <div className="text-muted-foreground px-1 text-xs">
              {preview ? (
                <RateEstimate value={preview} stale={ratesStale} emphasis />
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Loader2Icon className="size-3 animate-spin" /> Calculating…
                </span>
              )}
            </div>
          )}
        </div>

        <EntrySuggestionList
          suggestions={suggestions}
          onSelect={applySuggestion}
        >
          <Input
            id={`${formId}-description`}
            autoComplete="off"
            placeholder="Description (coffee, rent, salary…)"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            {...descriptionHandlers}
            maxLength={120}
            aria-label="Description"
            className="bg-surface-2 h-11 rounded-xl border-none"
          />
        </EntrySuggestionList>
      </div>

      <FormSection title={transferActive ? "Accounts" : "Account"}>
        <div
          className={transferActive ? "grid grid-cols-2 gap-3" : "grid gap-3"}
        >
          <div className="grid min-w-0 gap-1.5">
            <Label
              htmlFor={`${formId}-account`}
              className={transferActive ? undefined : "sr-only"}
            >
              {transferActive ? "From" : "Account"}
            </Label>
            {accountPicker}
          </div>
          {transferActive && (
            <div className="grid min-w-0 gap-1.5">
              <Label htmlFor={`${formId}-transfer-destination`}>To</Label>
              <AccountSelect
                id={`${formId}-transfer-destination`}
                sources={transferSources}
                value={transferDestination}
                onValueChange={setTransferDestination}
                variant="filled"
                emptyMessage="No other account to pick. Import or add one first."
              />
            </div>
          )}
        </div>
      </FormSection>

      <FormSection title="Details">
        <div className="grid grid-cols-2 gap-3">
          <DateField
            id={`${formId}-date`}
            label="Date"
            value={date}
            onChange={setDate}
          />
          <DateField
            id={`${formId}-time`}
            type="time"
            label="Time"
            required={false}
            value={time}
            onChange={setTime}
          />
          {feeAvailable && (
            <AmountField
              id={`${formId}-fee`}
              label="Fee (optional)"
              value={fee}
              onChange={setFee}
              currency={currency}
            />
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${formId}-tags`}>Tags</Label>
          <Input
            id={`${formId}-tags`}
            list={tagsId}
            placeholder="food, transport, rent…"
            value={tagsInput}
            onChange={(event) => setTagsInput(event.target.value)}
            maxLength={120}
            variant="filled"
          />
          {recentTags.length > 0 && (
            <datalist id={tagsId}>
              {recentTags.map((tag) => (
                <option key={tag} value={tag} />
              ))}
            </datalist>
          )}
        </div>
      </FormSection>

      {transferActive && (
        <FormSection title="Transfer">
          <TransferCreditFields
            idPrefix={`${formId}-transfer`}
            notReceived={transferNotReceived}
            onNotReceivedChange={setTransferNotReceived}
            creditedOn={transferCreditedOn}
            onCreditedOnChange={setTransferCreditedOn}
            sentOn={date}
          />
          <TransferFeeSection
            idPrefix={`${formId}-transfer`}
            fees={transferFees}
            onFeesChange={setTransferFees}
            sourceCurrency={currency}
            destinationCurrency={destinationCurrency}
            currencies={currencies}
            receivedAmount={receivedAmount}
            onReceivedAmountChange={setReceivedAmount}
            receivedCurrency={receivedCurrency}
            receivedRequired={transferReceivedRequired}
            onReceivedCurrencyChange={setReceivedCurrency}
            preview={transferPreview}
            pending={transferNotReceived}
          />
        </FormSection>
      )}

      {withdrawalActive && (
        <FormSection title="Withdrawal">
          <AmountCurrencyField
            id={`${formId}-withdrawal-total`}
            label="Total charged"
            value={withdrawalTotal}
            onChange={setWithdrawalTotal}
            currency={chargedCurrency}
            onCurrencyChange={setChargedCurrency}
            currencies={currencies}
            currencyAriaLabel="Charged currency"
          />
          <AmountField
            id={`${formId}-withdrawal-fee`}
            label="Fee (optional)"
            value={withdrawalFee}
            onChange={setWithdrawalFee}
            currency={chargedCurrency}
          />
          <p className="text-muted-foreground text-xs">
            Books total minus fee on the account. Cash received goes in the
            note.
          </p>
        </FormSection>
      )}

      {repeatAvailable && (
        <FormSection title="Reminder">
          <SwitchRow
            id={`${formId}-repeat-toggle`}
            label="Repeat as reminder"
            checked={repeat}
            onCheckedChange={setRepeat}
          />
          {repeatActive && (
            <RepeatFields
              idPrefix={`${formId}-repeat`}
              frequency={repeatFrequency}
              onFrequencyChange={setRepeatFrequency}
              intervalMonths={repeatInterval}
              onIntervalMonthsChange={setRepeatInterval}
              variant="filled"
            />
          )}
        </FormSection>
      )}

      <div className="bg-popover sticky bottom-0 pt-2 pb-4">
        <Button
          type="submit"
          onMouseDown={(event) => event.preventDefault()}
          disabled={submitDisabled}
          size="xl"
          className="w-full"
        >
          {pending ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
          Add
        </Button>
      </div>
    </form>
  );
}
