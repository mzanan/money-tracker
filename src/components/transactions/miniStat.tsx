"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { IconCircle } from "@/components/ui/iconCircle";

export function MiniStat({
  label,
  value,
  hint,
  icon,
  tone,
  active = false,
  dimmed = false,
  onClick,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: ReactNode;
  tone: "income" | "expense";
  active?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
}) {
  const interactive = onClick !== undefined;
  const Comp = interactive ? "button" : "div";

  return (
    <Comp
      type={interactive ? "button" : undefined}
      onClick={onClick}
      aria-pressed={interactive ? active : undefined}
      className={cn(
        "border-border flex w-full items-center gap-3 px-1 py-1.5 text-left transition-all duration-300 @lg:not-first:border-l @lg:not-first:pl-5",
        interactive && "cursor-pointer hover:opacity-80",
        "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
        dimmed && "opacity-40",
      )}
    >
      <IconCircle
        size="xs"
        tone={tone}
        className={cn(
          "transition-shadow duration-300",
          active &&
            (tone === "income"
              ? "ring-income ring-offset-card ring-2 ring-offset-2"
              : "ring-expense ring-offset-card ring-2 ring-offset-2"),
        )}
      >
        {icon}
      </IconCircle>
      <div className="grid min-w-0">
        <span className="text-muted-foreground text-xs">{label}</span>
        <span className="text-[15px] font-medium whitespace-nowrap tabular-nums">
          {value}
        </span>
        {hint && (
          <span className="text-muted-foreground text-xs whitespace-nowrap tabular-nums">
            {hint}
          </span>
        )}
      </div>
    </Comp>
  );
}
