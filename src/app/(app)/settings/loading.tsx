import { Skeleton } from "@/components/ui/skeleton";
import {
  SETTINGS_PAGE,
  SETTINGS_SECTIONS,
} from "@/lib/constants/settingsLayout";

export default function Loading() {
  return (
    <div className={SETTINGS_PAGE}>
      <Skeleton className="h-8 w-36 lg:col-span-2" />
      <div className="grid gap-2">
        <Skeleton className="rounded-card lg:rounded-inset h-72 w-full lg:h-64" />
      </div>
      <div className={SETTINGS_SECTIONS}>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="grid gap-3">
            <div className="grid gap-1.5">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-4 w-60" />
            </div>
            <Skeleton className="rounded-card h-40 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
