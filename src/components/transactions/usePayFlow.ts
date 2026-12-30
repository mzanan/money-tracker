"use client";

import { toast } from "sonner";
import { safeAction } from "@/lib/safeAction";
import { useRef, useState } from "react";

import { useConfirm } from "@/components/providers/confirmProvider";
import { useMoney } from "@/hooks/useMoney";
import { formatDateShort } from "@/lib/dates";
import { paymentDifference } from "@/lib/paymentReview";
import { useServerAction } from "@/hooks/useServerAction";
import {
  getReminderPayOptions,
  markReminderPaid,
  type ReminderPayOptions,
} from "@/lib/actions/reminders";

import type { RecurringPayment } from "@/types/db";

type Step = "candidates" | "form";

export function usePayFlow(today: string) {
  const [activeReminder, setActiveReminder] = useState<RecurringPayment | null>(
    null,
  );
  const [step, setStep] = useState<Step>("candidates");
  const [payDay, setPayDay] = useState(today);
  const [payOptions, setPayOptions] = useState<ReminderPayOptions | null>(null);
  const [checking, setChecking] = useState(false);
  const [pendingReminderId, setPendingReminderId] = useState<string | null>(
    null,
  );
  const confirm = useConfirm();
  const money = useMoney();
  const { run, pending } = useServerAction();
  const payRequestRef = useRef(0);

  async function fetchPayOptions(reminder: RecurringPayment, day: string) {
    if (reminder.amount == null) return;
    const requestId = ++payRequestRef.current;
    setChecking(true);
    const res = await safeAction(() => getReminderPayOptions(reminder.id, day));
    if (requestId !== payRequestRef.current) return;
    setChecking(false);
    if (!res.ok || !res.data) {
      close();
      toast.error(res.ok ? "Payment options unavailable" : res.error);
      return;
    }
    setPayOptions(res.data);
  }

  function start(reminder: RecurringPayment) {
    setActiveReminder(reminder);
    setStep("candidates");
    setPayDay(today);
    setPayOptions(null);
    fetchPayOptions(reminder, today);
  }

  function close() {
    payRequestRef.current++;
    setChecking(false);
    setActiveReminder(null);
    setStep("candidates");
  }

  function choosePayDay(day: string) {
    setPayDay(day);
    setPayOptions(null);
    if (activeReminder) fetchPayOptions(activeReminder, day);
  }

  function openAddExpense() {
    if (payOptions && !payOptions.debtPayment) setStep("form");
  }

  function backToCandidates() {
    setStep("candidates");
  }

  async function confirmPaid(linkTransactionId: string) {
    const reminder = activeReminder;
    if (!reminder || checking || payOptions?.debtPayment) return;
    const day = payDay;
    const candidate =
      payOptions &&
      [...payOptions.suggested, ...payOptions.recent].find(
        (c) => c.id === linkTransactionId,
      );
    if (!candidate || reminder.amount == null) return;
    const difference = paymentDifference(reminder, day, candidate);
    if (difference) {
      const request = payRequestRef.current;
      const expense = money(candidate.amount, {
        currency: candidate.currency,
        precise: true,
      });
      const expected = money(reminder.amount, {
        currency: reminder.currency ?? undefined,
        precise: true,
      });
      const ok = await confirm(
        `${difference} Use ${candidate.note || "this expense"} (${expense}, ${formatDateShort(candidate.occurredOn)}) to mark ${reminder.label} paid? You selected ${expected} on ${formatDateShort(day)}. This counts as one payment without adding another expense.`,
      );
      if (!ok || request !== payRequestRef.current) return;
    }
    setPendingReminderId(reminder.id);
    close();
    run(
      () =>
        markReminderPaid(reminder.id, day, {
          linkTransactionId,
          candidate,
          confirmed: Boolean(difference),
          expected: reminder,
        }),
      {
        success: (data) =>
          data?.completed
            ? "Last payment, reminder completed"
            : data?.linked
              ? "Marked paid, linked to the existing payment"
              : data?.expenseAdded
                ? "Expense added, marked paid"
                : "Marked paid, next due updated",
      },
    );
  }

  function markPaidOnly() {
    const reminder = activeReminder;
    if (!reminder || checking || payOptions?.debtPayment) return;
    const day = payDay;
    setPendingReminderId(reminder.id);
    close();
    run(
      () =>
        markReminderPaid(reminder.id, day, {
          skipExpense: true,
          expected: reminder,
        }),
      {
        success: (data) =>
          data?.completed
            ? "Last payment, reminder completed"
            : "Marked paid, next due updated",
      },
    );
  }

  return {
    activeReminder,
    start,
    close,
    payDay,
    payOptions,
    checking,
    pending,
    pendingReminderId,
    choosePayDay,
    confirmPaid,
    markPaidOnly,
    step,
    openAddExpense,
    backToCandidates,
  };
}
