import { Skeleton } from "@/components/ui/skeleton";
import { HOME_COLUMNS } from "@/lib/constants/accountCards";
import { cn } from "@/lib/utils";

import { AccountCardsSkeleton } from "./accountCardsSkeleton";
import { BalanceHeroSkeleton } from "./balanceHeroSkeleton";
import { MonthListSkeleton } from "./monthListSkeleton";
import { QuickActionsSkeleton } from "./quickActionsSkeleton";

export function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl lg:max-w-none">
      <AccountCardsSkeleton />
      <div className={cn(HOME_COLUMNS, "mt-3 lg:mt-8")}>
        <div className="grid min-w-0 gap-5 lg:col-start-2 lg:row-start-1 lg:p-1">
          <div className="flex gap-2">
            <Skeleton className="rounded-control h-7 w-19" />
            <Skeleton className="rounded-control h-7 w-24" />
          </div>
          <BalanceHeroSkeleton />
          <QuickActionsSkeleton className="max-lg:-order-1" />
        </div>
        <div className="grid min-w-0 content-start gap-3 lg:col-start-1 lg:row-start-1 lg:gap-5 lg:pt-1">
          <Skeleton className="h-7 w-36" />
          <MonthListSkeleton />
        </div>
      </div>
    </div>
  );
}
