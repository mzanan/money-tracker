"use client";

import { useState } from "react";
import { Loader2Icon } from "lucide-react";

import { AmountField } from "@/components/ui/amountCurrencyField";
import { Button } from "@/components/ui/button";

import { RateEstimate } from "@/components/ui/rateEstimate";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SwitchRow } from "@/components/ui/switchRow";

import { RepeatFields } from "@/components/reminders/repeatFields";

import { EntryAccountPicker } from "./entryAccountPicker";
import { EntrySuggestionList } from "./entrySuggestionList";
import { ENTRY_AMOUNT_LABELS } from "@/lib/entryTypes";

import { HeroAmountField } from "./heroAmountField";
import { DateField } from "@/components/ui/dateField";
import type { Kind } from "./kindToggle";

import { useQuickAddForm } from "./useQuickAddForm";
import styles from "./quickAddForm.module.css";

interface Props {
  recentTags: string[];
  source: string;
  onAdded?: (source?: string) => void;
  autoFocusAmount?: boolean;
  accountOptions: string[];
  entryType: Kind;
  switchSuggestion?: (next: Kind) => void;
}

export function QuickAddForm(props: Props) {
  const [version, reset] = useState(0);
  return (
    <EntryForm key={version} {...props} reset={() => reset(version + 1)} />
  );
}

function EntryForm({
  recentTags,
  source: initialSource,
  onAdded,
  autoFocusAmount = false,
  accountOptions,
  entryType,
  switchSuggestion,
  reset,
}: Props & { reset: () => void }) {
  const {
    source,
    sourceLabel,
    recoveryAmount,
    onSourceChange,
    restored,
    discard,
    retry,
    unavailable,
    amount,
    setAmount,
    currency,
    setCurrency,
    currencies,
    preview,
    ratesStale,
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
    initialSource,
    accountOptions,
    reset,
    onAdded,
    entryType,
    switchSuggestion,
  });

  if (retry || unavailable)
    return (
      <div className="grid gap-3">
        <p role="status">
          {retry ? "Save not confirmed" : "Account or currency unavailable"}
        </p>
        <p className="text-muted-foreground break-words">
          {retry?.note ?? description} · {recoveryAmount} · {sourceLabel} ·{" "}
          {date}
        </p>
        {retry && (
          <Button disabled={pending} onClick={handleSubmit}>
            Retry
          </Button>
        )}
        <Button variant="outline" disabled={pending} onClick={discard}>
          Discard
        </Button>
      </div>
    );

  return (
    <form
      id={formId}
      onSubmit={handleSubmit}
      className={`${styles.entryForm} grid min-w-0 gap-3 *:min-w-0`}
    >
      {restored && (
        <div className="flex items-center justify-between text-sm">
          <span role="status">Draft restored</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={discard}
          >
            Clear
          </Button>
        </div>
      )}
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

        <div className="grid gap-1.5">
          <Label htmlFor={`${formId}-description`}>Description</Label>
          <EntrySuggestionList
            suggestions={suggestions}
            onSelect={applySuggestion}
          >
            <Input
              id={`${formId}-description`}
              autoComplete="off"
              placeholder={
                entryType === "income"
                  ? "Salary, refund…"
                  : "Coffee, groceries…"
              }
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              {...descriptionHandlers}
              maxLength={120}
              aria-label="Description"
              className="bg-surface-2 h-11 rounded-xl border-none"
            />
          </EntrySuggestionList>
        </div>
      </div>

      <EntryAccountPicker
        label={entryType === "expense" ? "Paid from" : "Received in"}
        sources={accountOptions}
        value={source}
        onValueChange={onSourceChange}
      />
      <details className="grid gap-3">
        <summary className="text-muted-foreground cursor-pointer py-3 text-sm">
          Date, fees & tags
        </summary>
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
          <AmountField
            id={`${formId}-fee`}
            label="Fee (optional)"
            value={fee}
            onChange={setFee}
            currency={currency}
          />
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
      </details>

      {repeatAvailable && (
        <>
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
        </>
      )}

      <div className="bg-popover sticky bottom-0 pt-2 pb-4">
        <Button
          type="submit"
          onMouseDown={(event) => event.preventDefault()}
          disabled={submitDisabled}
          size="xl"
          className="w-full"
        >
          {pending && <Loader2Icon className="animate-spin" />} Save {entryType}
        </Button>
      </div>
    </form>
  );
}
