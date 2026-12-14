import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

import { MiniStatGroup } from "./miniStatGroup";
import { MiniStatSkeleton } from "./miniStatSkeleton";

export function BalanceHeroSkeleton() {
  return (
    <Surface padding="hero" aria-hidden>
      <div className="mb-4 flex items-center justify-between gap-2 lg:mb-6">
        <Skeleton className="rounded-control h-8 w-30" />
        <Skeleton className="h-7 w-36" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="rounded-control h-6 w-16" />
      </div>
      <Skeleton className="mt-2 h-8 w-48" />
      <div className="mt-2 flex h-5 items-center">
        <Skeleton className="h-3 w-48" />
      </div>
      <MiniStatGroup className="border-border mt-4 border-t pt-3">
        <MiniStatSkeleton />
        <MiniStatSkeleton />
      </MiniStatGroup>
    </Surface>
  );
}
