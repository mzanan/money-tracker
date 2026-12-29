"use client";

import { AccountSelect } from "./accountSelect";
import { AmountInput } from "@/components/ui/amountInput";
import {
  AmountCurrencyField,
  AmountField,
} from "@/components/ui/amountCurrencyField";
import { CurrencySelect } from "@/components/ui/currencySelect";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SwitchRow } from "@/components/ui/switchRow";
import { TagChip } from "@/components/ui/tagChip";
import { Textarea } from "@/components/ui/textarea";

import { EntrySuggestionList } from "./entrySuggestionList";
import { KindToggle } from "./kindToggle";
import { MOVE_TO_CASH_COPY } from "./moveToCashCopy";
import { DateField } from "@/components/ui/dateField";
import { TransferCreditFields } from "./transferCreditFields";
import { TransferFeeSection } from "./transferFeeSection";
import type { useTransactionForm } from "./useTransactionForm";

type TransactionFormState = ReturnType<typeof useTransactionForm>;

export function TransactionFormFields({
  form,
  txId,
  locked,
}: {
  form: TransactionFormState;
  txId?: string;
  locked?: boolean;
}) {
  const {
    sourceOptions,
    kind,
    setKind,
    amount,
    setAmount,
    currency,
    setCurrency,
    currencies,
    source,
    setSource,
    accountEditable,
    description,
    setDescription,
    suggestions,
    applySuggestion,
    descriptionHandlers,
    tags,
    tagInput,
    setTagInput,
    tagSuggestions,
    tagLimitReached,
    addTag,
    removeTag,
    date,
    setDate,
    time,
    setTime,
    timeLocked,
    transfer,
    setTransfer,
    transferToggleAvailable,
    transferActive,
    transferDraft,
    withdrawal,
    setWithdrawal,
    withdrawalToggleAvailable,
    withdrawalActive,
    withdrawalDraft,
    moveToCash,
    setMoveToCash,
    moveToCashAvailable,
    moveToCashActive,
    moveToCashDraft,
  } = form;

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2">
        <KindToggle kind={kind} onChange={setKind} disabled={locked} />
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="tx-form-amount">Amount</Label>
          <div className="flex items-center gap-1.5">
            <AmountInput
              data-entry-amount=""
              id="tx-form-amount"
              value={amount}
              onChange={setAmount}
              currency={currency}
              disabled={locked}
            />
            <CurrencySelect
              value={currency}
              onValueChange={setCurrency}
              currencies={currencies}
              className="w-24"
              disabled={locked}
            />
          </div>
        </div>
      </div>
      {locked && (
        <p className="text-muted-foreground -mt-2 text-xs">
          Amount, currency and kind aren&apos;t editable here (synced, transfer
          or withdrawal transaction).
        </p>
      )}

      {(!txId || accountEditable) && (
        <div className="grid gap-1.5">
          <Label htmlFor="tx-form-source">Account</Label>
          <AccountSelect
            id="tx-form-source"
            sources={sourceOptions}
            value={source}
            onValueChange={setSource}
          />
        </div>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor="tx-form-description">Description</Label>
        <EntrySuggestionList
          suggestions={suggestions}
          onSelect={applySuggestion}
        >
          <Textarea
            id="tx-form-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            {...descriptionHandlers}
            maxLength={280}
          />
        </EntrySuggestionList>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="tx-form-tags">
          Tags{tagLimitReached && " (max 10)"}
        </Label>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <TagChip key={tag} tag={tag} onRemove={() => removeTag(tag)} />
            ))}
          </div>
        )}
        <Input
          id="tx-form-tags"
          value={tagInput}
          disabled={tagLimitReached}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              addTag(tagInput);
            }
          }}
          placeholder={tagLimitReached ? "Max 10 tags" : "Add a tag…"}
          maxLength={40}
        />
        {tagSuggestions.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tagSuggestions.map((tag) => (
              <TagChip key={tag} tag={tag} onSelect={() => addTag(tag)} />
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <DateField
          id="tx-form-date"
          label="Date"
          value={date}
          onChange={setDate}
          variant="default"
        />
        <DateField
          id="tx-form-time"
          type="time"
          label="Time"
          required={false}
          value={time}
          onChange={setTime}
          disabled={timeLocked}
          variant="default"
        />
      </div>

      {txId && transferToggleAvailable && (
        <SwitchRow
          id="tx-form-transfer"
          label="Transfer"
          checked={transfer}
          onCheckedChange={setTransfer}
        />
      )}
      {txId && transferActive && (
        <>
          <div className="grid gap-1.5">
            <Label htmlFor="tx-form-transfer-destination">
              {kind === "income" ? "From account" : "To account"}
            </Label>
            <AccountSelect
              id="tx-form-transfer-destination"
              sources={transferDraft.sources}
              value={transferDraft.selected}
              onValueChange={transferDraft.setSelected}
              emptyMessage="No other account to pick. Import or add one first."
            />
          </div>
          {kind === "expense" && (
            <TransferCreditFields
              idPrefix="tx-form-transfer"
              notReceived={transferDraft.notReceived}
              onNotReceivedChange={transferDraft.setNotReceived}
              creditedOn={transferDraft.creditedOn}
              onCreditedOnChange={transferDraft.setCreditedOn}
              sentOn={date}
            />
          )}
          <TransferFeeSection
            idPrefix="tx-form-transfer"
            fees={transferDraft.fees}
            onFeesChange={transferDraft.setFees}
            sourceCurrency={transferDraft.originCurrency}
            destinationCurrency={transferDraft.destinationCurrency}
            currencies={currencies}
            receivedAmount={transferDraft.receivedAmount}
            onReceivedAmountChange={transferDraft.setReceivedAmount}
            receivedCurrency={transferDraft.receivedCurrency}
            receivedRequired={transferDraft.receivedRequired}
            onReceivedCurrencyChange={transferDraft.setReceivedCurrency}
            preview={transferDraft.preview}
            txKind={kind}
            pending={transferDraft.notReceived}
          />
        </>
      )}

      {txId && withdrawalToggleAvailable && (
        <SwitchRow
          id="tx-form-withdrawal"
          label="Withdrawal"
          checked={withdrawal}
          onCheckedChange={setWithdrawal}
        />
      )}
      {txId && withdrawalActive && (
        <>
          <AmountCurrencyField
            id="tx-form-withdrawal-total"
            label="Total charged"
            value={withdrawalDraft.total}
            onChange={withdrawalDraft.setTotal}
            currency={withdrawalDraft.chargedCurrency}
            onCurrencyChange={withdrawalDraft.setChargedCurrency}
            currencies={currencies}
            currencyAriaLabel="Charged currency"
          />
          <AmountField
            id="tx-form-withdrawal-fee"
            label="Fee (optional)"
            value={withdrawalDraft.fee}
            onChange={withdrawalDraft.setFee}
            currency={withdrawalDraft.chargedCurrency}
          />
          <p className="text-muted-foreground text-xs">
            Books total minus fee on the account. The current amount becomes the
            cash received in the note.
          </p>
        </>
      )}

      {txId && moveToCashAvailable && (
        <SwitchRow
          id="tx-form-move-to-cash"
          label={MOVE_TO_CASH_COPY.title}
          checked={moveToCash}
          onCheckedChange={setMoveToCash}
        />
      )}
      {txId && moveToCashActive && (
        <>
          <AmountCurrencyField
            id="tx-form-move-to-cash"
            label={MOVE_TO_CASH_COPY.amountLabel}
            value={moveToCashDraft.amount}
            onChange={moveToCashDraft.setAmount}
            currency={moveToCashDraft.currency}
            onCurrencyChange={moveToCashDraft.setCurrency}
            currencies={moveToCashDraft.currencies}
            currencyAriaLabel={MOVE_TO_CASH_COPY.currencyAriaLabel}
          />
          <p className="text-muted-foreground text-xs">
            {MOVE_TO_CASH_COPY.description}
          </p>
        </>
      )}
    </div>
  );
}
