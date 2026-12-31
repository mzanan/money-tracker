"use client";

import { XIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LoadingText } from "@/components/ui/loadingText";
import { Surface } from "@/components/ui/surface";

import { ALL_SOURCES } from "@/lib/constants/sources";
import { formatDateShort } from "@/lib/dates";
import type { DayTotals } from "@/lib/ledger/days";

import { DayGroup } from "./dayGroup";

export function DaySection({
  date,
  day,
  children,
  currency,
  onClose,
}: {
  date: string;
  day: DayTotals | null;
  children?: React.ReactNode;
  currency?: string;
  onClose: () => void;
}) {
  return (
    <Surface padding="list">
      <div className="flex items-center justify-between gap-2 px-3 pt-2">
        <span className="text-eyebrow">
          Selected day · {formatDateShort(date)}
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label="Clear selected day"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </div>
      {children}
      {!day ? (
        <div className="px-3 py-2">
          <LoadingText>Loading movements</LoadingText>
        </div>
      ) : day.movements.length > 0 ? (
        <DayGroup
          day={day}
          currency={currency}
          scope={ALL_SOURCES}
          showBudgetMonthBadges={false}
        />
      ) : (
        !children && (
          <p className="text-muted-foreground px-3 py-6 text-center text-sm">
            No transactions on this day.
          </p>
        )
      )}
    </Surface>
  );
}
