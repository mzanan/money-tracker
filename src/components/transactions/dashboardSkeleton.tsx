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
import { MonthListSkeleton } from "./monthListSkeleton";

export function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl lg:max-w-none">
      <div className={HOME_COLUMNS}>
        <div className={cn(HOME_SIDE, "grid min-w-0 gap-5")}>
          <AccountCardsSkeleton />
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
