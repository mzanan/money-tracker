"use client";

import { kindOfSource } from "@/lib/constants/sources";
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
  onOpening,
  cashActions,
  reimport = false,
}: {
  source: string;
  label: string;
  cashActions?: { onWithdraw?: () => void; onExchange: () => void };
  reimport?: boolean;
  onOpening?: () => void;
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
      <DropdownMenuContent align="end">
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
        {onOpening && (
          <DropdownMenuItem onSelect={() => runAfterMenuClose(onOpening)}>
            Set balance
          </DropdownMenuItem>
        )}
        {kindOfSource(source) !== "api" &&
          (isDefault ? (
            <DropdownMenuItem onSelect={clearDefault}>
              Remove as default account
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={makeDefault}>
              Set as default account
            </DropdownMenuItem>
          ))}
        {reimport && (
          <DropdownMenuItem onSelect={openReimport}>Re-import</DropdownMenuItem>
        )}
        {source !== "all" && (
          <DropdownMenuItem onSelect={archive}>
            Archive account
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
