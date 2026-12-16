import { Skeleton } from "@/components/ui/skeleton";
import {
  HOME_COLUMNS,
  HOME_LIST_BODY,
  HOME_LIST_COLUMN,
  HOME_LIST_HEADER,
  HOME_SIDE,
} from "@/lib/constants/accountCards";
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
        <div className={cn(HOME_SIDE, "grid min-w-0 gap-5")}>
          <BalanceHeroSkeleton />
          <QuickActionsSkeleton className="max-lg:-order-1" />
        </div>
        <div className={HOME_LIST_COLUMN}>
          <div className={HOME_LIST_HEADER}>
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-7 w-36" />
              <div className="flex shrink-0 gap-2">
                <Skeleton className="rounded-control h-7 w-9 @[24rem]:w-21" />
                <Skeleton className="rounded-control h-7 w-9 @[24rem]:w-25" />
              </div>
            </div>
          </div>
          <div className={HOME_LIST_BODY}>
            <MonthListSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}
