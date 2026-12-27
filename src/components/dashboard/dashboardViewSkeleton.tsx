import { Skeleton } from "@/components/ui/skeleton";

import { DashboardCardSkeleton } from "./dashboardCardSkeleton";

export function DashboardViewSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-xl gap-6 max-lg:pt-3 lg:max-w-none lg:grid-cols-2">
      <Skeleton className="h-8 w-36 max-lg:-mb-1 lg:col-span-2" />
      <DashboardCardSkeleton bodyClassName="h-32" />
      <DashboardCardSkeleton bodyClassName="h-36" />
    </div>
  );
}
