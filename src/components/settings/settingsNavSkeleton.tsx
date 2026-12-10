import { SETTINGS_GROUPS } from "@/components/settings/settingsNavItems";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SETTINGS_NAV,
  SETTINGS_NAV_GROUP,
  SETTINGS_NAV_ITEM,
  SETTINGS_NAV_LIST,
} from "@/lib/constants/settingsLayout";

export function SettingsNavSkeleton() {
  return (
    <div aria-hidden className={SETTINGS_NAV}>
      {SETTINGS_GROUPS.map((group) => (
        <div key={group.label} className={SETTINGS_NAV_GROUP}>
          <div className="flex h-4 items-center px-4 lg:px-3">
            <Skeleton className="h-3 w-14" />
          </div>
          <div className={SETTINGS_NAV_LIST}>
            {group.items.map((item) => (
              <div key={item.slug} className={SETTINGS_NAV_ITEM}>
                <Skeleton className="size-8 shrink-0 rounded-full lg:size-4" />
                <div className="flex h-5 flex-1 items-center">
                  <Skeleton className="h-3.5 w-28" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="px-1 lg:hidden">
        <Skeleton className="rounded-control h-8 w-28" />
      </div>
    </div>
  );
}
