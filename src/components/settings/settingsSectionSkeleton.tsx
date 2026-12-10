import { Skeleton } from "@/components/ui/skeleton";
import { SETTINGS_SECTION } from "@/lib/constants/settingsLayout";
import { cn } from "@/lib/utils";

export function SettingsSectionSkeleton({
  cards,
  hintLines = 1,
}: {
  cards: ReadonlyArray<string>;
  hintLines?: 1 | 2;
}) {
  return (
    <div aria-hidden className={SETTINGS_SECTION}>
      <div>
        <div className="flex h-7 items-center">
          <Skeleton className="h-5 w-32" />
        </div>
        <div className="mt-0.5">
          {Array.from({ length: hintLines }, (_, i) => (
            <div key={i} className="flex h-5 items-center">
              <Skeleton className="h-3.5 w-64 max-w-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="grid gap-4">
        {cards.map((height, i) => (
          <Skeleton key={i} className={cn("rounded-card w-full", height)} />
        ))}
      </div>
    </div>
  );
}
