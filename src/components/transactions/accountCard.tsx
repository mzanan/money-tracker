import type { ReactNode } from "react";

import { AmountWithCode } from "@/components/ui/amountWithCode";
import { RateEstimate } from "@/components/ui/rateEstimate";
import {
  ACCOUNT_CARD_PADDING,
  ACCOUNT_CARD_SIZE,
  ACCOUNT_CARD_WIDTH,
} from "@/lib/constants/accountCards";
import { cn } from "@/lib/utils";

import { AmountsToggle } from "./amountsToggle";

export function AccountCard({
  source,
  label,
  tone,
  featured,
  amountsToggle,
  selected,
  amount,
  currency,
  inBase,
  note,
  onSelect,
  menu,
}: {
  source: string;
  label: string;
  tone: string;
  featured: boolean;
  amountsToggle: boolean;
  selected: boolean;
  amount: string;
  currency: string;
  inBase: string | null;
  note: string | null;
  onSelect: () => void;
  menu: ReactNode;
}) {
  return (
    <div
      role="presentation"
      data-carousel-item={source}
      className={cn(
        ACCOUNT_CARD_SIZE,
        ACCOUNT_CARD_PADDING,
        "relative flex flex-col justify-between transition-[opacity,scale] duration-500 ease-(--ease-soft)",
        featured ? ACCOUNT_CARD_WIDTH.featured : ACCOUNT_CARD_WIDTH.default,
        tone,
        selected
          ? "ring-primary ring-offset-background ring-2 ring-offset-2"
          : "scale-[0.97] opacity-80 hover:opacity-100",
      )}
    >
      <button
        type="button"
        role="tab"
        aria-selected={selected}
        aria-label={label}
        onClick={onSelect}
        className="focus-visible:ring-ring absolute inset-0 rounded-[inherit] focus-visible:ring-2 focus-visible:outline-none"
      />
      <div className="pointer-events-none relative flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1">
          <span className="truncate text-sm font-semibold">{label}</span>
          {amountsToggle && (
            <span className="pointer-events-auto -my-1">
              <AmountsToggle />
            </span>
          )}
        </span>
        <span className="pointer-events-auto -my-1 -mr-1.5">{menu}</span>
      </div>
      <div className="pointer-events-none relative min-w-0">
        <p
          className={cn(
            "truncate leading-none font-semibold tracking-[-0.03em] tabular-nums",
            featured
              ? "text-[1.875rem] lg:text-[2rem]"
              : "text-[1.875rem] lg:text-2xl",
          )}
        >
          <AmountWithCode
            amount={amount}
            code={currency}
            codeClassName="text-current text-[0.42em] font-normal opacity-85 lg:text-[0.5em]"
          />
        </p>
        <p className="mt-1 h-4 text-xs opacity-85">
          {note ?? (inBase && <RateEstimate value={inBase} showRate={false} />)}
        </p>
      </div>
    </div>
  );
}
