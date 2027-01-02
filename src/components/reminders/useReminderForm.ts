"use client";

import { useState } from "react";
import { toast } from "sonner";

import { useServerAction } from "@/hooks/useServerAction";
import { useSettings } from "@/hooks/useSettings";
import {
  createReminder,
  stopReminder,
  updateReminder,
} from "@/lib/actions/reminders";
import { amountValidationError, toInputDigits } from "@/lib/currency";
import { computeNextDue, parseIntervalMonths } from "@/lib/reminders";

import type { RecurringFrequency, RecurringPayment } from "@/types/db";

export type ReminderSeed = {
  label?: string;
  amount?: number | null;
  currency?: string | null;
  source?: string | null;
  frequency?: RecurringFrequency;
  intervalMonths?: number | null;
  installmentsTotal?: number | null;
  lastPaidOn?: string | null;
  nextDueOn?: string;
  note?: string | null;
  linkTransactionId?: string | null;
};

interface Params {
  reminder?: RecurringPayment;
  seed?: ReminderSeed;
  onSaved?: () => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function useReminderForm({
  reminder,
  seed,
  onSaved,
  open: openProp,
  onOpenChange,
}: Params) {
  const settings = useSettings();
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => {
    onOpenChange?.(next);
    if (openProp === undefined) setOpenState(next);
  };
  const { run, pending } = useServerAction();

  const isEdit = Boolean(reminder);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(
    reminder?.updated_at ?? "",
  );
  const base: ReminderSeed = reminder
    ? {
        label: reminder.label,
        amount: reminder.amount,
        currency: reminder.currency,
        source: reminder.source,
        frequency: reminder.frequency,
        intervalMonths: reminder.interval_months,
        installmentsTotal: reminder.installments_total,
        lastPaidOn: reminder.last_paid_on,
        nextDueOn: reminder.next_due_on,
        note: reminder.note,
      }
    : (seed ?? {});

  const baseCurrency = base.currency ?? settings.base_currency;
  const baseAmount =
    base.amount != null ? toInputDigits(base.amount, baseCurrency) : "";

  const [label, setLabel] = useState(base.label ?? "");
  const [amount, setAmount] = useState(baseAmount);
  const [currency, setCurrency] = useState(baseCurrency);
  const [frequency, setFrequency] = useState<RecurringFrequency>(
    base.frequency ?? "MONTHLY",
  );
  const [intervalMonths, setIntervalMonths] = useState(
    base.intervalMonths != null ? String(base.intervalMonths) : "6",
  );
  const [installments, setInstallments] = useState(
    base.installmentsTotal != null ? String(base.installmentsTotal) : "",
  );
  const [lastPaidOn, setLastPaidOn] = useState(base.lastPaidOn ?? "");
  const [nextDueOn, setDue] = useState(base.nextDueOn ?? "");
  const autoDue =
    !isEdit && (!base.nextDueOn || Boolean(base.linkTransactionId));
  const [fromLastPaid, setFromLastPaid] = useState(autoDue);
  function setNextDueOn(value: string) {
    setFromLastPaid(false);
    setDue(value);
  }
  const [note, setNote] = useState(base.note ?? "");

  function recalc() {
    if (!lastPaidOn) return;
    setFromLastPaid(true);
    setDue(
      computeNextDue(
        lastPaidOn,
        frequency,
        parseIntervalMonths(intervalMonths),
      ),
    );
  }

  function recalcFrom(
    nextLastPaid: string,
    nextFrequency: RecurringFrequency,
    nextInterval: string,
  ) {
    if (!fromLastPaid || !nextLastPaid) return;
    setDue(
      computeNextDue(
        nextLastPaid,
        nextFrequency,
        parseIntervalMonths(nextInterval),
      ),
    );
  }

  function changeFrequency(next: RecurringFrequency) {
    setFrequency(next);
    recalcFrom(lastPaidOn, next, intervalMonths);
  }

  function changeIntervalMonths(value: string) {
    setIntervalMonths(value);
    recalcFrom(lastPaidOn, frequency, value);
  }

  function reset() {
    setExpectedUpdatedAt(reminder?.updated_at ?? "");
    setLabel(base.label ?? "");
    setAmount(baseAmount);
    setCurrency(baseCurrency);
    setFrequency(base.frequency ?? "MONTHLY");
    setIntervalMonths(
      base.intervalMonths != null ? String(base.intervalMonths) : "6",
    );
    setInstallments(
      base.installmentsTotal != null ? String(base.installmentsTotal) : "",
    );
    setLastPaidOn(base.lastPaidOn ?? "");
    setDue(base.nextDueOn ?? "");
    setFromLastPaid(autoDue);
    setNote(base.note ?? "");
  }

  function submit() {
    const parsedAmount = amount.trim() ? Number(amount) : null;
    const amountError =
      parsedAmount && parsedAmount > 0 && currency
        ? amountValidationError(parsedAmount, currency)
        : null;
    if (amountError) {
      toast.error(amountError);
      return;
    }
    const payload = {
      label: label.trim(),
      amount: parsedAmount && parsedAmount > 0 ? parsedAmount : null,
      currency: currency || null,
      frequency,
      intervalMonths:
        frequency === "CUSTOM_MONTHS"
          ? parseIntervalMonths(intervalMonths)
          : null,
      installmentsTotal:
        installments.trim() && Number(installments) > 0
          ? Math.floor(Number(installments))
          : null,
      lastPaidOn: lastPaidOn || null,
      fromLastPaid: fromLastPaid && Boolean(lastPaidOn),
      nextDueOn,
      source: base.source ?? null,
      note: note.trim() || null,
    };

    run<unknown>(
      () =>
        reminder
          ? updateReminder({ ...payload, id: reminder.id, expectedUpdatedAt })
          : createReminder({
              ...payload,
              linkTransactionId: base.linkTransactionId ?? null,
            }),
      {
        success: isEdit ? "Reminder updated" : "Reminder saved",
        onSuccess: () => {
          setOpen(false);
          onSaved?.();
        },
      },
    );
  }

  function stop() {
    if (!reminder) return;
    run(() => stopReminder(reminder.id), {
      confirm: `Stop reminder "${reminder.label}"? It moves to completed and stops repeating.`,
      success: "Reminder stopped",
      onSuccess: () => {
        setOpen(false);
        onSaved?.();
      },
    });
  }

  const currencies = settings.currencies.includes(currency)
    ? settings.currencies
    : [currency, ...settings.currencies];

  return {
    open,
    setOpen,
    reset,
    isEdit,
    label,
    setLabel,
    note,
    setNote,
    amount,
    setAmount,
    currency,
    setCurrency,
    currencies,
    frequency,
    setFrequency,
    recalc,
    recalcFrom,
    changeFrequency,
    changeIntervalMonths,
    intervalMonths,
    setIntervalMonths,
    installments,
    setInstallments,
    lastPaidOn,
    setLastPaidOn,
    nextDueOn,
    setNextDueOn,
    submit,
    stop,
    pending,
  };
}
