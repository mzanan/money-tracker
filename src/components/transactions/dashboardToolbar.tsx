"use client";

import {
  CalendarDaysIcon,
  PiggyBankIcon,
  SlidersHorizontalIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BUDGET_ENABLED } from "@/lib/featureFlags";

import type { PanelMode } from "./useDashboardControls";

export function DashboardToolbar({
  panel,
  onToggle,
  activeFilters = 0,
}: {
  panel: PanelMode;
  onToggle: (mode: PanelMode) => void;
  activeFilters?: number;
}) {
  return (
    <div className="flex shrink-0 gap-2">
      <Button
        variant="outline"
        size="sm"
        className="relative after:absolute after:-inset-x-1 after:-inset-y-2"
        aria-pressed={panel === "filters"}
        aria-label={
          activeFilters > 0 ? `Filters, ${activeFilters} active` : "Filters"
        }
        onClick={() => onToggle("filters")}
      >
        <SlidersHorizontalIcon />
        <span className="hidden @[24rem]:inline">Filters</span>
        {activeFilters > 0 && (
          <Badge size="xs" aria-hidden>
            {activeFilters}
          </Badge>
        )}
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="relative after:absolute after:-inset-x-1 after:-inset-y-2"
        aria-pressed={panel === "calendar"}
        aria-label="Calendar"
        onClick={() => onToggle("calendar")}
      >
        <CalendarDaysIcon />
        <span className="hidden @[24rem]:inline">Calendar</span>
      </Button>
      {BUDGET_ENABLED && (
        <Button
          variant="outline"
          size="sm"
          className="relative after:absolute after:-inset-x-1 after:-inset-y-2"
          aria-pressed={panel === "budget"}
          aria-label="Budget"
          onClick={() => onToggle("budget")}
        >
          <PiggyBankIcon />
          <span className="hidden @[24rem]:inline">Budget</span>
        </Button>
      )}
    </div>
  );
}
