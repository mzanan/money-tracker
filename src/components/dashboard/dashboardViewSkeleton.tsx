import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

import { DashboardCardSkeleton } from "./dashboardCardSkeleton";

const TREND_BARS = 6;
const TREND_LINES = ["w-36", "w-52", "w-28"] as const;

export function DashboardViewSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-xl gap-5 *:min-w-0 lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:mb-2">
        <Skeleton className="h-8 w-36 lg:h-9" />
        <div className="flex items-center gap-1">
          <Skeleton className="size-7" />
          <Skeleton className="h-5 w-28" />
          <Skeleton className="size-7" />
        </div>
      </div>
      <Surface aria-hidden className="grid gap-3 lg:col-span-2">
        <div className="flex h-5 items-center">
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="flex h-34 items-end gap-2 lg:h-50">
          {Array.from({ length: TREND_BARS }, (_, i) => (
            <Skeleton key={i} className="h-full flex-1 rounded-lg" />
          ))}
        </div>
        <div className="grid gap-1.5">
          {TREND_LINES.map((width, index) => (
            <div
              key={width}
              className={cn(
                "flex items-end justify-between",
                index === 0 ? "h-8" : "h-5",
              )}
            >
              <Skeleton className={cn("h-3.5", width)} />
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </div>
      </Surface>
      <DashboardCardSkeleton icon bodyClassName="h-39" />
      <DashboardCardSkeleton bodyClassName="h-23" />
      <DashboardCardSkeleton bodyClassName="h-54" />
      <DashboardCardSkeleton icon bodyClassName="h-35" />
      <DashboardCardSkeleton bodyClassName="h-19" />
    </div>
  );
}
