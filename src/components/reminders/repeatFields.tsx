"use client";

import { FREQUENCY_OPTIONS } from "@/lib/reminders";
import { cn } from "@/lib/utils";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { RecurringFrequency } from "@/types/db";

export function RepeatFields({
  idPrefix,
  frequency,
  onFrequencyChange,
  intervalMonths,
  onIntervalMonthsChange,
  className,
  variant = "default",
}: {
  idPrefix: string;
  frequency: RecurringFrequency;
  onFrequencyChange: (frequency: RecurringFrequency) => void;
  intervalMonths: string;
  onIntervalMonthsChange: (value: string) => void;
  className?: string;
  variant?: "default" | "filled";
}) {
  return (
    <div className={cn("grid grid-cols-2 gap-3", className)}>
      <div className="grid gap-2">
        <Label htmlFor={`${idPrefix}-freq`}>Repeats</Label>
        <Select
          value={frequency}
          onValueChange={(value) =>
            onFrequencyChange(value as RecurringFrequency)
          }
        >
          <SelectTrigger id={`${idPrefix}-freq`} variant={variant}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FREQUENCY_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {frequency === "CUSTOM_MONTHS" && (
        <div className="grid gap-2">
          <Label htmlFor={`${idPrefix}-interval`}>Months</Label>
          <Input
            id={`${idPrefix}-interval`}
            inputMode="numeric"
            value={intervalMonths}
            onChange={(event) => onIntervalMonthsChange(event.target.value)}
            placeholder="6"
            variant={variant}
          />
        </div>
      )}
    </div>
  );
}
