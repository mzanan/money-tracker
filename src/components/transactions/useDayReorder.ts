"use client";

import { useState } from "react";

import { useServerAction } from "@/hooks/useServerAction";
import { useTimezone } from "@/hooks/useSettings";
import { moveMovement } from "@/lib/actions/reorder";
import { moveItem, neighborsOf, sameOrder } from "@/lib/arrays";
import {
  canReorderItems,
  reorderItems,
  transactionIdAt,
} from "@/lib/ledger/reorder";
import { useUiStore } from "@/stores/uiStore";

import type { Movement } from "@/types/ledger";

export function useDayReorder(
  movements: ReadonlyArray<Movement>,
  enabled: boolean,
) {
  const timezone = useTimezone();
  const txSelectMode = useUiStore((state) => state.txSelectMode);
  const { run, pending } = useServerAction();
  const [reordering, setReordering] = useState(false);
  const [optimistic, setOptimistic] = useState<{
    base: string[];
    ids: string[];
  } | null>(null);

  const baseIds = movements.map((movement) => movement.id);
  const current = optimistic && sameOrder(optimistic.base, baseIds);
  if (optimistic && !current) setOptimistic(null);
  const ids = current ? optimistic.ids : baseIds;
  const items = reorderItems(movements, ids);
  const reservesToggle = enabled && canReorderItems(items);
  const showToggle = reservesToggle && !txSelectMode;

  function handleMove(activeId: string, overId: string) {
    if (pending) return;
    const next = moveItem(ids, activeId, overId);
    const moved = transactionIdAt(movements, activeId);
    if (!moved || sameOrder(next, ids)) return;
    const { above, below } = neighborsOf(next, activeId);
    setOptimistic({ base: baseIds, ids: next });
    run(
      () =>
        moveMovement({
          id: moved,
          aboveId: transactionIdAt(movements, above),
          belowId: transactionIdAt(movements, below),
          timezone,
        }),
      { onError: () => setOptimistic(null) },
    );
  }

  return {
    reservesToggle,
    showToggle,
    sorting: reordering && showToggle,
    toggleReordering: () => setReordering((on) => !on),
    items,
    handleMove,
    pending,
  };
}
