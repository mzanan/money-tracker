"use client";

import { DndContext, closestCenter } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import type { ReactNode } from "react";

import { SortableListRow } from "./sortableListRow";
import { useSortableList } from "./useSortableList";

export interface SortableListItem {
  id: string;
  locked?: boolean;
}

export function SortableList<T extends SortableListItem>({
  items,
  onMove,
  renderItem,
  disabled = false,
  handleLabel = "Drag to reorder",
  lockedLabel = "Fixed position",
}: {
  items: ReadonlyArray<T>;
  onMove: (activeId: string, overId: string) => void;
  renderItem: (item: T) => ReactNode;
  disabled?: boolean;
  handleLabel?: string;
  lockedLabel?: string;
}) {
  const { sensors, handleDragEnd, ids } = useSortableList(items, onMove);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="grid min-w-0 gap-px">
          {items.map((item) => (
            <SortableListRow
              key={item.id}
              id={item.id}
              locked={item.locked}
              disabled={disabled}
              handleLabel={handleLabel}
              lockedLabel={lockedLabel}
            >
              {renderItem(item)}
            </SortableListRow>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
