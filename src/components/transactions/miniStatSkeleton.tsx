import { Skeleton } from "@/components/ui/skeleton";

export function MiniStatSkeleton() {
  return (
    <div className="flex items-center gap-3 px-1 py-1.5">
      <Skeleton className="size-8 rounded-full" />
      <div className="grid gap-1.5">
        <Skeleton className="h-3 w-8" />
        <Skeleton className="h-4 w-20" />
      </div>
    </div>
  );
}
