"use client";

import { ENTRY_TYPE_LABELS, type EntryType } from "@/lib/entryTypes";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function EntryTypeTabs({
  value,
  options,
  onChange,
}: {
  value: EntryType;
  options: EntryType[];
  onChange: (value: EntryType) => void;
}) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => onChange(next as EntryType)}
      aria-label="Movement type"
    >
      <TabsList className="h-10 w-full">
        {options.map((option) => (
          <TabsTrigger key={option} value={option}>
            {ENTRY_TYPE_LABELS[option]}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
