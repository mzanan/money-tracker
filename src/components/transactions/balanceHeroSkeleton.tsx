import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

import { MiniStatSkeleton } from "./miniStatSkeleton";

export function BalanceHeroSkeleton() {
  return (
    <Surface padding="lg" aria-hidden>
      <div className="mb-8 flex items-center justify-between gap-2">
        <Skeleton className="rounded-control h-8 w-30" />
        <Skeleton className="h-7 w-36" />
      </div>
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="rounded-control h-6 w-16" />
      </div>
      <div className="mt-1 flex h-5 items-center">
        <Skeleton className="h-3 w-48" />
      </div>
      <div className="mt-4 grid grid-cols-2">
        <MiniStatSkeleton />
        <MiniStatSkeleton />
      </div>
      <div className="border-border mt-5 flex items-center justify-between border-t pt-4">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-4 w-20" />
      </div>
    </Surface>
  );
}
