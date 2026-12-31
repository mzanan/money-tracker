"use client";

import { ChevronLeftIcon } from "lucide-react";

import { useAccountLabels } from "@/hooks/useAccountLabels";
import { paymentDifference } from "@/lib/paymentReview";
import { useMoney } from "@/hooks/useMoney";
import { resolveSourceLabel } from "@/lib/constants/sources";
import { formatDateShort, formatYmd, parseYmd } from "@/lib/dates";
import type { ReminderPaymentCandidate } from "@/lib/actions/reminders";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Skeleton } from "@/components/ui/skeleton";
import { TappableRow } from "@/components/ui/tappableRow";

import type { RecurringPayment } from "@/types/db";

import { usePayCandidatesPanel } from "./usePayCandidatesPanel";

function CandidateButton({
  match,
  review,
  onClick,
}: {
  match: ReminderPaymentCandidate;
  review: boolean;
  onClick: () => void;
}) {
  const accountLabels = useAccountLabels();
  const money = useMoney();
  return (
    <TappableRow
      type="button"
      bordered
      justify="between"
      className="min-w-0"
      onClick={onClick}
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">
          {resolveSourceLabel(match.source, accountLabels)}
          {match.note ? ` · ${match.note}` : ""}
        </span>
        <span className="text-muted-foreground block text-xs">
          {formatDateShort(match.occurredOn)} ·{" "}
          {review ? "Review before linking" : "Link this payment"}
        </span>
      </span>
      <span className="shrink-0 text-sm font-semibold tabular-nums">
        -{money(match.amount, { currency: match.currency })}
      </span>
    </TappableRow>
  );
}

function CandidateSkeleton() {
  return (
    <div className="border-border rounded-inset grid gap-2 border px-4 py-3">
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-3 w-1/3" />
    </div>
  );
}

export function PayCandidatesPanel({
  reminder,
  today,
  day,
  loading,
  suggested,
  recent,
  onChooseDay,
  onLink,
  onCreate,
  onSkip,
  onBack,
}: {
  reminder: RecurringPayment;
  today: string;
  day: string;
  loading: boolean;
  suggested: ReminderPaymentCandidate[];
  recent: ReminderPaymentCandidate[];
  onChooseDay: (day: string) => void;
  onLink: (transactionId: string) => void;
  onCreate: () => void;
  onSkip: () => void;
  onBack: () => void;
}) {
  const {
    month,
    setMonth,
    showLoading,
    yesterday,
    isToday,
    isYesterday,
    pickDay,
  } = usePayCandidatesPanel({ day, today, loading, onChooseDay });
  const money = useMoney();
  const candidates = [...suggested, ...recent];
  const hasAmount = reminder.amount != null;

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Back to calendar"
          onClick={onBack}
        >
          <ChevronLeftIcon />
        </Button>
        <div className="min-w-0">
          <p className="text-sm font-semibold wrap-anywhere">
            Mark {reminder.label} paid
          </p>
          {reminder.amount != null && (
            <p className="text-muted-foreground text-xs tabular-nums">
              {money(reminder.amount, { currency: reminder.currency ?? "USD" })}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-2">
        <span className="text-eyebrow">When did you pay?</span>
        <div className="flex gap-2">
          <Button
            variant={isToday ? "default" : "outline"}
            className="flex-1"
            onClick={() => pickDay(today)}
          >
            Today
          </Button>
          <Button
            variant={isYesterday ? "default" : "outline"}
            className="flex-1"
            onClick={() => pickDay(yesterday)}
          >
            Yesterday
          </Button>
        </div>
        <div className="flex justify-center">
          <Calendar
            mode="single"
            className="bg-transparent"
            month={month}
            onMonthChange={setMonth}
            selected={parseYmd(day)}
            disabled={{ after: parseYmd(today) }}
            onSelect={(date) => {
              if (date) pickDay(formatYmd(date));
            }}
          />
        </div>
      </div>

      {hasAmount ? (
        <div className="grid gap-2">
          <span className="text-eyebrow">Existing expenses</span>
          {showLoading ? (
            <>
              <CandidateSkeleton />
              <CandidateSkeleton />
            </>
          ) : loading ? null : candidates.length > 0 ? (
            candidates.map((match) => (
              <CandidateButton
                key={match.id}
                match={match}
                review={Boolean(paymentDifference(reminder, day, match))}
                onClick={() => onLink(match.id)}
              />
            ))
          ) : (
            <p className="text-muted-foreground px-1 text-sm">
              No expense found for {formatDateShort(day)}.
            </p>
          )}
          <Button variant="outline" disabled={loading} onClick={onCreate}>
            {candidates.length > 0
              ? "None of these, add a new expense"
              : "Add the expense"}
          </Button>
        </div>
      ) : (
        <Button variant="default" onClick={onSkip}>
          Mark as done
        </Button>
      )}
    </div>
  );
}
