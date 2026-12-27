"use client";

import { useRef } from "react";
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

import { CashWithdrawalFields } from "@/components/cash/cashWithdrawalForm";
import { useCashWithdrawalForm } from "@/components/cash/useCashWithdrawalForm";
import { useWithdrawalTab } from "./useWithdrawalTab";
import { PanelSettingsLink } from "./panelSettingsLink";
import { AccountSelect } from "./accountSelect";
import { EntrySuggestionList } from "./entrySuggestionList";
import type { EntryType } from "@/lib/entryTypes";

import { EntryTypeTabs } from "./entryTypeTabs";
import { HeroAmountField } from "./heroAmountField";
import { DateField } from "@/components/ui/dateField";
import { TransferCreditFields } from "./transferCreditFields";
import { TransferFeeSection } from "./transferFeeSection";
import { useQuickAddForm } from "./useQuickAddForm";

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
  const draft = useQuickAddForm({ source, onAdded, initialEntryType });
  const bodyRef = useRef<HTMLDivElement>(null);
  const tab = useWithdrawalTab(source, accountOptions, draft);
  return (
    <div className="grid h-full min-w-0 grid-rows-[auto_minmax(0,1fr)]">
      <EntryTypeTabs
        value={tab.active ? "withdrawal" : draft.entryType}
        options={tab.options}
        onChange={(type) => {
          tab.select(type);
          bodyRef.current?.scrollTo(0, 0);
        }}
      />
      <div ref={bodyRef} className="-mx-4 min-w-0 overflow-y-auto px-4 pt-6">
        {!tab.active && (
          <EntryForm
            draft={draft}
            source={source}
            accountOptions={accountOptions}
            recentTags={recentTags}
            autoFocusAmount={autoFocusAmount}
            onSourceChange={onSourceChange}
          />
        )}
        {tab.origin ? (
          <WithdrawalTab
            key={tab.origin}
            source={tab.origin}
            tab={tab}
            recentTags={recentTags}
            onAdded={onAdded}
          />
        ) : (
          tab.active && (
            <div className="grid gap-2 pb-8">
              {tab.origins.length ? (
                <>
                  <Label htmlFor={`${draft.formId}-origin`}>
                    Which account did you withdraw cash from?
                  </Label>
                  <AccountSelect
                    id={`${draft.formId}-origin`}
                    sources={tab.origins}
                    value=""
                    variant="filled"
                    onValueChange={tab.setOrigin}
                  />
                </>
              ) : (
                <p className="text-muted-foreground text-sm">
                  To record a cash withdrawal,{" "}
                  <PanelSettingsLink section="accounts">
                    add an account
                  </PanelSettingsLink>{" "}
                  to withdraw from.
                </p>
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
}

function WithdrawalTab({
  source,
  tab,
  recentTags,
  onAdded,
}: Pick<Props, "source" | "recentTags" | "onAdded"> & {
  tab: ReturnType<typeof useWithdrawalTab>;
}) {
  const cash = useCashWithdrawalForm(source, onAdded);
  const expense = useQuickAddForm({
    source: cash.source,
    initialEntryType: "withdrawal",
    onAdded,
  });

  if (!tab.active) return null;

  return (
    <div className="grid min-w-0 gap-4">
      <SwitchRow
        id={`${expense.formId}-withdrawal-expense`}
        label="Record as an expense"
        checked={tab.asExpense}
        onCheckedChange={tab.setAsExpense}
        disabled={expense.pending || cash.pending}
      />
      {tab.asExpense ? (
        <EntryForm
          draft={expense}
          source={cash.source}
          recentTags={recentTags}
          accountOptions={tab.origins}
          onSourceChange={cash.setSource}
        />
      ) : (
        <div className="pb-8">
          <CashWithdrawalFields compact draft={cash} sources={tab.origins} />
        </div>
      )}
    </div>
  );
}

function EntryForm({
  draft,
  source,
  accountOptions = [],
  onSourceChange,
  recentTags,
  autoFocusAmount,
}: Omit<Props, "initialEntryType" | "onAdded"> & {
  draft: ReturnType<typeof useQuickAddForm>;
}) {
  const {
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
  } = draft;

  const accountPicker =
    accountOptions.length > 1 && onSourceChange ? (
      <AccountSelect
        id={`${formId}-account`}
        sources={accountOptions}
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
      className="flex min-h-full min-w-0 flex-col gap-6 *:shrink-0"
    >
      <div className="grid gap-3">
        <div className="grid gap-1.5">
          <HeroAmountField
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
            The full charge counts as spending. Your Cash balance stays the
            same.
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

      <div className="bg-popover sticky bottom-0 z-10 -mx-4 mt-auto px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <Button
          type="submit"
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
