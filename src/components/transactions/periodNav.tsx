"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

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
  return (
    <div className="flex items-center gap-0.5">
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
    </div>
  );
}
