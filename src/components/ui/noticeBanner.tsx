import { ChevronRightIcon, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

import { IconCircle } from "./iconCircle";

export function NoticeBanner({
  icon: Icon,
  title,
  detail,
  tone = "primary",
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  tone?: "primary" | "destructive";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-card bg-card shadow-card ring-border/70 hover:bg-accent/60 flex w-full items-center gap-3 px-4 py-3.5 text-left ring-1 transition-colors duration-300"
    >
      <IconCircle size="sm" tone={tone}>
        <Icon className="size-[18px]" />
      </IconCircle>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{title}</p>
        <p
          className={cn(
            "truncate text-xs",
            tone === "destructive"
              ? "text-destructive"
              : "text-muted-foreground",
          )}
        >
          {detail}
        </p>
      </div>
      <ChevronRightIcon className="text-muted-foreground size-4 shrink-0" />
    </button>
  );
}
