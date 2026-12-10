"use client";

import dynamic from "next/dynamic";
import { ArrowUpDownIcon } from "lucide-react";

import { LoadingText } from "@/components/ui/loadingText";
import { TextAction } from "@/components/ui/textAction";
import { cn } from "@/lib/utils";

import { TransactionRow } from "./transactionRow";
import { useDayReorder } from "./useDayReorder";

import type { MovementScope } from "@/lib/ledger/scope";
import type { Movement } from "@/types/ledger";

const DayReorderList = dynamic(
  () => import("./dayReorderList").then((module) => module.DayReorderList),
  {
    loading: () => (
      <div className="px-3 py-2">
        <LoadingText>Loading</LoadingText>
      </div>
    ),
  },
);

export function DayMovements({
  movements,
  scope,
  showRowDate,
  showBudgetMonthBadges,
  recurringNotes,
  reorderable,
}: {
  movements: ReadonlyArray<Movement>;
  scope: MovementScope;
  showRowDate: boolean;
  showBudgetMonthBadges: boolean;
  recurringNotes?: Set<string>;
  reorderable: boolean;
}) {
  const reorder = useDayReorder(movements, reorderable);

  return (
    <>
      {reorder.reservesToggle && (
        <div className="flex justify-end px-3">
          <TextAction
            size="xs"
            label={reorder.sorting ? "Done" : "Reorder"}
            onClick={reorder.toggleReordering}
            aria-pressed={reorder.sorting}
            className={cn(!reorder.showToggle && "invisible")}
          >
            <ArrowUpDownIcon className="size-3.5" />
          </TextAction>
        </div>
      )}
      {reorder.sorting ? (
        <DayReorderList
          items={reorder.items}
          onMove={reorder.handleMove}
          disabled={reorder.pending}
          scope={scope}
          showBudgetMonthBadges={showBudgetMonthBadges}
          recurringNotes={recurringNotes}
        />
      ) : (
        reorder.items.map(({ movement }) => (
          <TransactionRow
            key={movement.id}
            movement={movement}
            scope={scope}
            showDate={showRowDate}
            showBudgetMonthBadges={showBudgetMonthBadges}
            recurringNotes={recurringNotes}
          />
        ))
      )}
    </>
  );
}
