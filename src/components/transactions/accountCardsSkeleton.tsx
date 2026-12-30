import { Skeleton } from "@/components/ui/skeleton";

export function AccountCardsSkeleton() {
  return (
    <div aria-hidden className="grid gap-3">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mb-2 h-9 w-40" />
      <Skeleton className="h-44 rounded-[var(--radius)]" />
      <Skeleton className="h-12 rounded-[var(--radius)]" />
    </div>
  );
}
