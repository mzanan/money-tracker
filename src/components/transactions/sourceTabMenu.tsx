"use client";

import { EllipsisIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useSourceTabMenu } from "./useSourceTabMenu";

export function SourceTabMenu({
  source,
  label,
  cashActions,
  onOpening,
  reimport = false,
}: {
  source: string;
  label: string;
  cashActions?: { onWithdraw?: () => void; onExchange: () => void };
  onOpening?: () => void;
  reimport?: boolean;
}) {
  const {
    runAfterMenuClose,
    isDefault,
    makeDefault,
    clearDefault,
    archive,
    pending,
    openWithdraw,
    openExchange,
    openReimport,
  } = useSourceTabMenu(source, cashActions);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm-touch"
            disabled={pending}
            aria-label={`${label} options`}
            className="text-inherit opacity-70 hover:bg-transparent hover:text-inherit hover:opacity-100 aria-expanded:bg-transparent"
          >
            <EllipsisIcon aria-hidden className="size-4.5" />
          </Button>
        }
      />
      <DropdownMenuContent
        align="end"
        className="w-max min-w-44 [&_[role=menuitem]]:min-h-11"
      >
        {onOpening && (
          <DropdownMenuItem onSelect={() => runAfterMenuClose(onOpening)}>
            Opening balance
          </DropdownMenuItem>
        )}
        {isDefault ? (
          <DropdownMenuItem onSelect={clearDefault}>
            Remove as default
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={makeDefault}>
            Set as default
          </DropdownMenuItem>
        )}
        {openWithdraw && (
          <DropdownMenuItem onSelect={openWithdraw}>
            Withdraw cash
          </DropdownMenuItem>
        )}
        {openExchange && (
          <DropdownMenuItem onSelect={openExchange}>
            Exchange cash
          </DropdownMenuItem>
        )}
        {reimport && (
          <DropdownMenuItem onSelect={openReimport}>Re-import</DropdownMenuItem>
        )}
        {source !== "all" && (
          <DropdownMenuItem onSelect={archive}>Archive tab</DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
