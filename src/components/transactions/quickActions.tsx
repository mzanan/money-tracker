"use client";

import {
  ArrowDownLeftIcon,
  ArrowLeftRightIcon,
  ArrowUpRightIcon,
  ImageUpIcon,
  Loader2Icon,
} from "lucide-react";

import type { Ref } from "react";

import { ActionTile } from "@/components/ui/actionTile";
import { IconCircle } from "@/components/ui/iconCircle";
import type { EntryType } from "@/lib/entryTypes";

import { ImportFromImage } from "./importFromImage";

export function QuickActions({
  canAdd,
  onAdd,
  importSources,
  ref,
}: {
  canAdd: boolean;
  onAdd: (type: EntryType) => void;
  importSources: string[];
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} className="grid grid-cols-4 gap-2.5">
      {canAdd && (
        <>
          <ActionTile
            label="Expense"
            onClick={() => onAdd("expense")}
            icon={
              <IconCircle tone="solid">
                <ArrowUpRightIcon className="size-4.5" />
              </IconCircle>
            }
          />
          <ActionTile
            label="Income"
            onClick={() => onAdd("income")}
            icon={
              <IconCircle tone="income">
                <ArrowDownLeftIcon className="size-4.5" />
              </IconCircle>
            }
          />
          <ActionTile
            label="Transfer"
            onClick={() => onAdd("transfer")}
            icon={
              <IconCircle tone="neutral">
                <ArrowLeftRightIcon className="size-4.5" />
              </IconCircle>
            }
          />
        </>
      )}
      <ImportFromImage
        existingSources={importSources}
        trigger={(busy) => (
          <ActionTile
            label="Scan"
            disabled={busy}
            icon={
              <IconCircle tone="neutral">
                {busy ? (
                  <Loader2Icon className="size-4.5 animate-spin" />
                ) : (
                  <ImageUpIcon className="size-4.5" />
                )}
              </IconCircle>
            }
          />
        )}
      />
    </div>
  );
}
