import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

export function ActionTile({
  icon,
  label,
  className,
  ...props
}: ComponentProps<"button"> & { icon: ReactNode; label: string }) {
  return (
    <button
      type="button"
      className={cn(
        "bg-card shadow-card ring-border text-foreground rounded-inset hover:bg-muted/60 flex min-w-0 flex-col items-center gap-2 px-1 py-3.5 text-[13px] font-medium ring-1 transition-[scale,background-color] duration-300 ease-(--ease-soft) active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
        "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
        className,
      )}
      {...props}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}
