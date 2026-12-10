import { Skeleton } from "@/components/ui/skeleton";
import { SETTINGS_SECTION } from "@/lib/constants/settingsLayout";
import { cn } from "@/lib/utils";

export function SettingsSectionSkeleton({
  cards,
}: {
  cards: ReadonlyArray<string>;
}) {
  return (
    <div aria-hidden className={SETTINGS_SECTION}>
      <div className="grid gap-1.5 pt-1 pb-1">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <div className="grid gap-4">
        {cards.map((height, i) => (
          <Skeleton key={i} className={cn("rounded-card w-full", height)} />
        ))}
      </div>
    </div>
  );
}
