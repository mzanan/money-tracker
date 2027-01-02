"use client";

import { useState, useRef, useEffect } from "react";
import { CircleCheckIcon, CreditCardIcon, WalletIcon } from "lucide-react";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { resolveSourceLabel } from "@/lib/constants/sources";
import { accountCardTone } from "@/lib/constants/accountCards";
import { cn, containEscape } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export function EntryAccountPicker({
  label,
  sources,
  value,
  onValueChange,
  order = sources,
}: {
  label: string;
  sources: string[] | null;
  value: string;
  onValueChange: (source: string) => void;
  order?: string[] | null;
}) {
  const [open, setOpen] = useState(false);
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const item = selected.current;
    const list = item?.parentElement;
    if (!item || !list) return;
    list.scrollLeft =
      item.offsetLeft - (list.clientWidth - item.clientWidth) / 2;
  }, [value, sources?.length]);
  const labels = useAccountLabels();
  const name = (s: string) => resolveSourceLabel(s, labels);
  if (!sources?.length)
    return (
      <p className="text-muted-foreground text-sm">
        {sources
          ? "No other account to pick. Import or add one first."
          : "Loading accounts…"}
      </p>
    );
  return (
    <div role="group" aria-label={label} className="grid min-w-0 gap-2">
      <div className="flex min-h-8 items-center justify-between gap-2 text-sm font-medium">
        {label}
        {sources.length > 1 && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button type="button" size="sm" variant="link" className="px-0">
                All accounts ({sources.length})
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              collisionPadding={12}
              onEscapeKeyDown={containEscape()}
              className="w-80 max-w-[calc(100vw-1.5rem)] p-0"
            >
              <Command
                label={label}
                className="max-h-(--radix-popover-content-available-height)"
              >
                <CommandInput
                  placeholder="Search accounts"
                  className="text-base"
                />
                <CommandList>
                  <CommandEmpty>No accounts found</CommandEmpty>
                  {sources.map((s) => (
                    <CommandItem
                      className="min-h-11 wrap-anywhere"
                      key={s}
                      value={s}
                      keywords={[name(s)]}
                      onSelect={() => {
                        onValueChange(s);
                        setOpen(false);
                      }}
                    >
                      {name(s)}
                      {s === value && <CircleCheckIcon className="ml-auto" />}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        )}
      </div>
      <div className="relative flex min-w-0 scrollbar-none gap-2 overflow-x-auto p-1">
        {sources.map((s) => {
          const Icon = s === "manual" ? WalletIcon : CreditCardIcon;
          const index = order?.indexOf(s) ?? -1;
          return (
            <button
              key={s}
              type="button"
              ref={s === value ? selected : undefined}
              aria-pressed={s === value}
              onClick={() => {
                if (s !== value) onValueChange(s);
              }}
              className={cn(
                "rounded-account-card grid min-h-20 w-28 min-w-0 shrink-0 cursor-pointer content-between gap-2 p-3 text-left text-sm font-semibold wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-4 motion-safe:transition-transform motion-safe:active:scale-95",
                accountCardTone(index < 0 ? sources.indexOf(s) : index),
                s === value &&
                  "ring-primary ring-offset-popover ring-2 ring-offset-2",
              )}
            >
              <span className="flex justify-between">
                <Icon className="size-5" />
                {s === value && <CircleCheckIcon className="size-5" />}
              </span>
              {name(s)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
