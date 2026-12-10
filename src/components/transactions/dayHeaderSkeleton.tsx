import { Skeleton } from "@/components/ui/skeleton";

export function DayHeaderSkeleton() {
  return (
    <div className="flex h-15 items-center justify-between gap-3 px-3">
      <div className="flex items-center gap-2">
        <Skeleton className="size-4" />
        <div className="grid gap-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <Skeleton className="h-5 w-20" />
    </div>
  );
}
