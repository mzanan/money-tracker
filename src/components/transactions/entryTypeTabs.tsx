"use client";

import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  BanknoteArrowDownIcon,
} from "lucide-react";
import { ENTRY_TYPE_LABELS, type EntryType } from "@/lib/entryTypes";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const ENTRY_ICONS = {
  expense: ArrowUpRightIcon,
  income: ArrowDownLeftIcon,
  transfer: ArrowLeftRightIcon,
  withdrawal: BanknoteArrowDownIcon,
};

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
      <TabsList className="w-full group-data-horizontal/tabs:h-16">
        {options.map((option) => {
          const Icon = ENTRY_ICONS[option];
          return (
            <TabsTrigger
              key={option}
              value={option}
              className="text-micro flex-col gap-1 px-0"
            >
              <Icon className="size-5" />
              {ENTRY_TYPE_LABELS[option]}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
