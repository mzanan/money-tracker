"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { formatYm, monthBounds, parseYmd } from "@/lib/dates";

import { dayTotalsList, type DayTotals } from "@/lib/ledger/days";
import { ALL_SOURCES } from "@/lib/constants/sources";
import { useDayTotalsCurrency } from "./useDayTotalsCurrency";
import { useCalendarMonth } from "@/hooks/useMonthly";
import type { RecurringPayment } from "@/types/db";

import { useDrawerStep } from "./drawerStepContext";
import { usePayFlow } from "./usePayFlow";

type ReminderScope = "month" | "all" | "done";

export function useCalendarPanel({
  open,
  yearMonth,
  selectedDay,
  selectedSource,
  reminders,
  completedReminders,
  today,
}: {
  open: boolean;
  yearMonth: string;
  selectedDay: string | null;
  selectedSource: string;
  reminders: RecurringPayment[];
  completedReminders: RecurringPayment[];
  today: string;
}) {
  const defaultMonth = parseYmd(`${yearMonth}-01`);
  const selected = selectedDay ? parseYmd(selectedDay) : undefined;

  const [visibleMonth, setVisibleMonth] = useState<Date>(defaultMonth);
  const [reminderScope, setReminderScope] = useState<ReminderScope>("month");
  const visibleYearMonth = formatYm(visibleMonth);
  const payFlow = usePayFlow(today);
  const paymentRef = useRef<HTMLDivElement>(null);
  const paying = Boolean(payFlow.activeReminder);
  const payingDebt = Boolean(payFlow.payOptions?.debtPayment);

  useLayoutEffect(() => {
    if (!paying) return;
    const viewport = paymentRef.current?.closest(
      '[data-slot="dashboard-panel-scroll"]',
    );
    viewport?.scrollTo({ top: 0, behavior: "instant" });
  }, [paying, payFlow.step, payingDebt]);

  useEffect(() => {
    if (!open) payFlow.close();
  }, [open, payFlow]);

  const stepApi = useDrawerStep();
  const payFlowRef = useRef(payFlow);

  useEffect(() => {
    payFlowRef.current = payFlow;
  }, [payFlow]);

  useEffect(() => {
    if (!stepApi) return;
    return stepApi.registerBack(() => {
      const flow = payFlowRef.current;
      if (!flow.activeReminder) return false;
      if (flow.step === "form") {
        flow.backToCandidates();
        return true;
      }
      flow.close();
      return true;
    });
  }, [stepApi]);

  const visibleLedger = useCalendarMonth(visibleYearMonth, open);
  const activityDates = useMemo(() => {
    const dates = new Set(visibleLedger?.adjacentActivityDates);
    for (const movement of visibleLedger?.movements ?? []) {
      dates.add(movement.occurredOn);
    }
    return dates;
  }, [visibleLedger]);
  const dayLedger = useCalendarMonth(
    selectedDay?.slice(0, 7) ?? visibleYearMonth,
    open && !!selectedDay,
  );
  const selectedDayRows = useMemo(
    () =>
      selectedDay
        ? (dayLedger?.movements.filter(
            (movement) => movement.occurredOn === selectedDay,
          ) ?? [])
        : [],
    [selectedDay, dayLedger],
  );
  const selectedDayCurrency = useDayTotalsCurrency(
    selectedSource,
    selectedDayRows,
  );

  const selectedDayGroup = useMemo<DayTotals | null>(() => {
    if (!selectedDay || !dayLedger) return null;
    const group = dayTotalsList(selectedDayRows, {
      scope: ALL_SOURCES,
      currency: selectedDayCurrency,
      ratesByDate: dayLedger.ratesByDate,
    }).find((day) => day.date === selectedDay);
    return (
      group ?? {
        date: selectedDay,
        movements: [],
        income: 0,
        expense: 0,
        net: 0,
      }
    );
  }, [selectedDay, selectedDayRows, selectedDayCurrency, dayLedger]);

  const [shownDay, setShownDay] = useState<DayTotals | null>(selectedDayGroup);
  if (selectedDayGroup && selectedDayGroup !== shownDay) {
    setShownDay(selectedDayGroup);
  }

  const { dayReminders, shownReminders, allShownAbove } = useMemo(() => {
    const dayReminders = reminders.filter((r) => r.next_due_on === selectedDay);
    if (reminderScope === "done")
      return {
        dayReminders,
        shownReminders: completedReminders,
        allShownAbove: false,
      };
    const [start, end] = monthBounds(visibleYearMonth);
    const due = reminders.filter(
      (r) =>
        reminderScope === "all" ||
        (r.next_due_on >= start && r.next_due_on <= end),
    );
    const shownReminders = due
      .filter((r) => r.next_due_on !== selectedDay)
      .sort((a, b) => a.next_due_on.localeCompare(b.next_due_on));
    return {
      dayReminders,
      shownReminders,
      allShownAbove: due.length > 0 && !shownReminders.length,
    };
  }, [
    reminders,
    completedReminders,
    reminderScope,
    visibleYearMonth,
    selectedDay,
  ]);

  return {
    defaultMonth,
    selected,
    visibleMonth,
    setVisibleMonth,
    reminderScope,
    setReminderScope,
    visibleYearMonth,
    payFlow,
    paymentRef,
    shownDay,
    dayLedger,
    activityDates,
    shownDate: selectedDay ?? shownDay?.date,
    selectedDayCurrency,
    dayReminders,
    allShownAbove,
    shownReminders,
  };
}
