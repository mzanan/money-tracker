"use client";

import { useState, type ComponentProps } from "react";
import { ChevronDownIcon } from "lucide-react";

import { getCurrency } from "@/lib/constants/currencies";
import { cn, containEscape } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import type { SelectTrigger } from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

function matchCurrency(code: string, search: string) {
  const query = search.trim().toLowerCase();
  if (code.toLowerCase() === query) return 1;
  if (code.toLowerCase().includes(query)) return 0.8;
  return getCurrency(code).name.toLowerCase().includes(query) ? 0.5 : 0;
}

export function CurrencySelect(props: {
  value: string | undefined;
  onValueChange: (value: string) => void;
  currencies: readonly string[];
  showName?: boolean;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  ariaLabel?: string;
  variant?: ComponentProps<typeof SelectTrigger>["variant"];
}) {
  const [open, setOpen] = useState(false);
  const { currencies, value, onValueChange, variant = "default" } = props;

  const options =
    value && currencies.includes(value)
      ? [value, ...currencies.filter((code) => code !== value)]
      : currencies;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          role="combobox"
          id={props.id}
          aria-label={props.ariaLabel}
          disabled={props.disabled}
          variant={variant === "default" ? "outline" : "ghost"}
          className={cn(
            "h-9 justify-between gap-1 px-2 font-normal",
            variant === "filled" && "bg-surface-2",
            props.className,
          )}
        >
          {value && props.showName
            ? `${value} · ${getCurrency(value).name}`
            : (value ?? props.placeholder)}
          <ChevronDownIcon className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      {open && (
        <PopoverContent
          aria-label="Choose a currency"
          align="end"
          collisionPadding={12}
          className="w-80 max-w-[calc(100vw-1.5rem)] rounded-xl p-0"
          onEscapeKeyDown={containEscape()}
          onOpenAutoFocus={(event) => {
            if (window.matchMedia("(pointer: coarse)").matches)
              event.preventDefault();
          }}
        >
          <Command
            label="Search currencies"
            filter={matchCurrency}
            className="max-h-(--radix-popover-content-available-height)"
          >
            <CommandInput
              placeholder="Search by name or code"
              className="text-base md:text-sm"
            />
            <CommandList className="mt-1 max-h-66">
              <CommandEmpty>No currencies found</CommandEmpty>
              {options.map((code) => (
                <CommandItem
                  key={code}
                  value={code}
                  data-checked={code === value}
                  className="h-11 cursor-pointer rounded-lg"
                  onSelect={() => {
                    onValueChange(code);
                    setOpen(false);
                  }}
                >
                  <span className="font-medium">{code}</span>
                  <span className="text-muted-foreground truncate">
                    · {getCurrency(code).name}
                  </span>
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      )}
    </Popover>
  );
}
