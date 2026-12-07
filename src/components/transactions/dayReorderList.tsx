"use client";

import { SortableList } from "@/components/ui/sortableList";

import { TransactionRow } from "./transactionRow";

import type { DayReorderItem } from "@/lib/ledger/reorder";
import type { MovementScope } from "@/lib/ledger/scope";

export function DayReorderList({
  items,
  onMove,
  disabled,
  scope,
  showBudgetMonthBadges,
  recurringNotes,
}: {
  items: ReadonlyArray<DayReorderItem>;
  onMove: (activeId: string, overId: string) => void;
  disabled: boolean;
  scope: MovementScope;
  showBudgetMonthBadges?: boolean;
  recurringNotes?: Set<string>;
}) {
  return (
    <SortableList
      items={items}
      onMove={onMove}
      disabled={disabled}
      lockedLabel="Synced time, fixed position"
      renderItem={(item) => (
        <TransactionRow
          movement={item.movement}
          scope={scope}
          showBudgetMonthBadges={showBudgetMonthBadges}
          recurringNotes={recurringNotes}
        />
      )}
    />
  );
}
