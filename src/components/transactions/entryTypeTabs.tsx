"use client";

import type { Kind } from "./kindToggle";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function EntryTypeTabs({
  value,

  onChange,
}: {
  value: Kind;
  onChange: (value: Kind) => void;
}) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => onChange(next as Kind)}
      aria-label="Movement type"
    >
      <TabsList className="w-full group-data-horizontal/tabs:h-12">
        {(["expense", "income"] as const).map((option) => (
          <TabsTrigger key={option} value={option}>
            {option === "expense" ? "Expense" : "Income"}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
