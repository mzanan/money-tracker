"use client";

import { MoreVerticalIcon, PencilIcon, Trash2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDeferredMenuAction } from "@/hooks/useDeferredMenuAction";

export function ReminderActionsMenu({
  onEdit,
  onDelete,
  disabled,
}: {
  onEdit?: () => void;
  onDelete: () => void;
  disabled?: boolean;
}) {
  const runAfterMenuClose = useDeferredMenuAction();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            disabled={disabled}
            className="text-muted-foreground hover:text-foreground size-11"
            aria-label="More actions"
          >
            <MoreVerticalIcon />
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        {onEdit && (
          <DropdownMenuItem onSelect={() => runAfterMenuClose(onEdit)}>
            <PencilIcon />
            Edit
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => runAfterMenuClose(onDelete)}
          variant="destructive"
        >
          <Trash2Icon />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
