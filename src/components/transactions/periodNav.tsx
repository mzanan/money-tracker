"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useMonthly } from "@/hooks/useMonthly";
import { formatYearMonthShort } from "@/lib/dates";

export function PeriodNav({
  label,
  canPrev,
  canNext,
  onShift,
  prevLabel,
  nextLabel,
  sizers,
}: {
  label: string;
  canPrev: boolean;
  canNext: boolean;
  onShift: (delta: number) => void;
  prevLabel: string;
  nextLabel: string;
  sizers: readonly string[];
}) {
  const { pendingMonth } = useMonthly();
  return (
    <div className="relative flex items-center gap-0.5">
      <Button
        variant="ghost"
        size="icon-sm-touch"
        onClick={() => onShift(-1)}
        disabled={!canPrev}
        aria-label={prevLabel}
      >
        <ChevronLeftIcon />
      </Button>
      <span className="text-foreground grid px-1 text-center text-sm font-medium whitespace-nowrap tabular-nums">
        <span className="col-start-1 row-start-1">{label}</span>
        {sizers.map((sizer) => (
          <span
            key={sizer}
            aria-hidden
            className="invisible col-start-1 row-start-1"
          >
            {sizer}
          </span>
        ))}
      </span>
      <Button
        variant="ghost"
        size="icon-sm-touch"
        onClick={() => onShift(1)}
        disabled={!canNext}
        aria-label={nextLabel}
      >
        <ChevronRightIcon />
      </Button>
      <span
        role="status"
        className="text-muted-foreground text-caption pointer-events-none absolute inset-x-0 top-full flex items-center justify-center gap-1 whitespace-nowrap"
      >
        {pendingMonth && (
          <>
            <Spinner aria-hidden className="size-3" />
            Loading {formatYearMonthShort(pendingMonth)}
          </>
        )}
      </span>
    </div>
  );
}
