"use client";

import { GripVerticalIcon, LockIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useSortableListRow } from "./useSortableListRow";

export function SortableListRow({
  id,
  locked = false,
  disabled = false,
  handleLabel,
  lockedLabel,
  children,
}: {
  id: string;
  locked?: boolean;
  disabled?: boolean;
  handleLabel: string;
  lockedLabel: string;
  children: ReactNode;
}) {
  const { setNodeRef, style, isDragging, handleProps } = useSortableListRow(
    id,
    locked,
    disabled,
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "bg-card relative flex min-w-0 items-center",
        isDragging && "z-10 shadow-md",
      )}
    >
      {locked ? (
        <Button
          variant="ghost"
          size="icon-sm"
          disabled
          aria-label={lockedLabel}
          className="shrink-0"
        >
          <LockIcon />
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={handleLabel}
          disabled={disabled}
          className="text-muted-foreground shrink-0 cursor-grab touch-none active:cursor-grabbing"
          {...handleProps}
        >
          <GripVerticalIcon />
        </Button>
      )}
      <div className="pointer-events-none min-w-0 flex-1">{children}</div>
    </div>
  );
}
