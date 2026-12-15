import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

import { BalanceHeroHeader } from "./balanceHeroHeader";
import { MiniStatGroup } from "./miniStatGroup";
import { MiniStatSkeleton } from "./miniStatSkeleton";

export function BalanceHeroSkeleton() {
  return (
    <Surface padding="hero" aria-hidden>
      <BalanceHeroHeader
        tabs={
          <Skeleton className="rounded-control @hero-nav:w-30 h-8 w-full" />
        }
        nav={<Skeleton className="h-7 w-36" />}
      />
      <MiniStatGroup>
        <MiniStatSkeleton />
        <MiniStatSkeleton />
      </MiniStatGroup>
      <div className="border-border mt-3 border-t pt-3">
        <div className="flex h-5 items-center gap-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-24" />
        </div>
      </div>
    </Surface>
  );
}
