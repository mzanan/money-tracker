import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

export default function Loading() {
  return (
    <div aria-hidden className="mx-auto grid w-full max-w-xl gap-5">
      <div className="flex items-center gap-2">
        <Skeleton className="size-8 rounded-lg" />
        <div className="grid gap-1.5">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3 w-64" />
        </div>
      </div>
      <Surface padding="sm" className="grid gap-3">
        <div className="flex gap-2">
          <Skeleton className="h-8 w-32 rounded-lg" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
        <Skeleton className="h-3 w-56" />
      </Surface>
    </div>
  );
}
