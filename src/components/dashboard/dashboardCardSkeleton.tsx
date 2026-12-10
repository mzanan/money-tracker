import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

export function DashboardCardSkeleton({
  icon = false,
  bodyClassName,
}: {
  icon?: boolean;
  bodyClassName: string;
}) {
  return (
    <Surface aria-hidden className="grid gap-4">
      <div className="flex items-center gap-3">
        {icon && <Skeleton className="size-10 rounded-full" />}
        <Skeleton className="h-4 w-28" />
      </div>
      <Skeleton className={cn("rounded-inset w-full", bodyClassName)} />
    </Surface>
  );
}
