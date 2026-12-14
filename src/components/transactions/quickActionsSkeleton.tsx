import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const LABEL_WIDTHS = ["w-14", "w-12", "w-14", "w-9"] as const;

export function QuickActionsSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("grid grid-cols-4 gap-2.5", className)}>
      {LABEL_WIDTHS.map((width, i) => (
        <div
          key={i}
          className="surface-card rounded-inset flex flex-col items-center gap-2 py-3.5"
        >
          <Skeleton className="size-10 rounded-full" />
          <Skeleton className={cn("my-0.75 h-3.5", width)} />
        </div>
      ))}
    </div>
  );
}
