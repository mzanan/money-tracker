"use client";

import { TriangleIcon } from "lucide-react";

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
  reimport = false,
}: {
  source: string;
  label: string;
  cashActions?: { onWithdraw?: () => void; onExchange: () => void };
  reimport?: boolean;
}) {
  const {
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
            size="icon-2xs"
            disabled={pending}
            aria-label={`${label} tab options`}
            className="text-muted-foreground hover:text-foreground"
          >
            <TriangleIcon
              aria-hidden
              className="size-2.5 rotate-180"
              fill="currentColor"
              strokeWidth={1}
            />
          </Button>
        }
      />
      <DropdownMenuContent align="start">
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
