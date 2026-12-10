import { Skeleton } from "@/components/ui/skeleton";

export function DashboardViewSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-xl gap-5 lg:max-w-none lg:grid-cols-2 lg:items-start lg:gap-6">
      <div className="flex items-center justify-between gap-2 lg:col-span-2 lg:mb-2">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-8 w-40 rounded-full" />
      </div>
      <Skeleton className="rounded-card h-72 lg:col-span-2 lg:h-80" />
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="rounded-card h-44" />
      ))}
    </div>
  );
}
