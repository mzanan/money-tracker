import { Skeleton } from "@/components/ui/skeleton";
import {
  ACCOUNT_CARD_SIZE,
  ACCOUNT_CARD_WIDTH,
  HOME_COLUMNS,
} from "@/lib/constants/accountCards";
import { cn } from "@/lib/utils";

export function DashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl lg:max-w-none">
      <div className="-mx-4 flex gap-3 overflow-hidden px-4 py-2 sm:mx-0 sm:px-0">
        <Skeleton
          className={cn(ACCOUNT_CARD_SIZE, ACCOUNT_CARD_WIDTH.featured)}
        />
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton
            key={i}
            className={cn(ACCOUNT_CARD_SIZE, ACCOUNT_CARD_WIDTH.default)}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-center gap-1.5 lg:hidden">
        <Skeleton className="h-1.5 w-5 rounded-full" />
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="size-1.5 rounded-full" />
        ))}
      </div>
      <div className={cn(HOME_COLUMNS, "mt-4 lg:mt-8")}>
        <div className="grid gap-5 lg:col-start-2 lg:row-start-1 lg:p-1">
          <div className="flex gap-2">
            <Skeleton className="rounded-control h-7 w-20" />
            <Skeleton className="rounded-control h-7 w-24" />
          </div>
          <Skeleton className="rounded-card h-72" />
          <div className="grid grid-cols-4 gap-2.5">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="rounded-inset h-22" />
            ))}
          </div>
        </div>
        <div className="grid content-start gap-3 lg:col-start-1 lg:row-start-1 lg:gap-5 lg:pt-1">
          <Skeleton className="h-7 w-40" />
          <div className="rounded-card bg-card ring-border grid gap-5 p-5 ring-1">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-10 rounded-full" />
                <div className="grid flex-1 gap-1.5">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
