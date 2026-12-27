"use client";

import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  BanknoteArrowDownIcon,
} from "lucide-react";
import { ENTRY_TYPE_LABELS, type EntryType } from "@/lib/entryTypes";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const MOBILE_TABS = {
  expense: { label: "Expense", icon: ArrowUpRightIcon },
  income: { label: "Income", icon: ArrowDownLeftIcon },
  transfer: { label: "Transfer", icon: ArrowLeftRightIcon },
  withdrawal: { label: "Withdraw", icon: BanknoteArrowDownIcon },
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
      <TabsList className="h-10 w-full max-lg:group-data-horizontal/tabs:h-16">
        {options.map((option) => {
          const { label, icon: Icon } = MOBILE_TABS[option];
          return (
            <TabsTrigger
              key={option}
              value={option}
              className="max-lg:text-micro max-lg:flex-col max-lg:gap-1 max-lg:px-0"
            >
              <Icon className="size-5 lg:hidden" />
              <span className="lg:hidden">{label}</span>
              <span className="max-lg:hidden">{ENTRY_TYPE_LABELS[option]}</span>
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
