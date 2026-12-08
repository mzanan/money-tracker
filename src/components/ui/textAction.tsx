import type { ComponentProps, ReactNode, Ref } from "react";

import { cn } from "@/lib/utils";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function TextAction({
  className,
  children,
  label,
  compact = false,
  labelRef,
  size = "default",
  ...props
}: ComponentProps<"button"> & {
  size?: "default" | "xs";
  label?: ReactNode;
  compact?: boolean;
  labelRef?: Ref<HTMLSpanElement>;
}) {
  const button = (
    <button
      type="button"
      className={cn(
        "text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 font-medium transition-colors disabled:opacity-50",
        size === "xs" ? "text-xs" : "py-3 text-sm",
        compact &&
          label !== undefined &&
          "relative after:absolute after:-inset-x-2.5 after:-inset-y-1",
        className,
      )}
      {...props}
    >
      {children}
      {label !== undefined && (
        <span ref={labelRef} className={cn(compact && "sr-only")}>
          {label}
        </span>
      )}
    </button>
  );
  if (!compact || label === undefined) return button;
  return (
    <Tooltip
      onOpenChange={(open, details) => {
        if (open && details.reason === "trigger-focus") details.cancel();
      }}
    >
      <TooltipTrigger render={button} />
      <TooltipContent>{props["aria-label"] ?? label}</TooltipContent>
    </Tooltip>
  );
}
