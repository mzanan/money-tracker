import { SettingsNavSkeleton } from "@/components/settings/settingsNavSkeleton";
import { SettingsSectionSkeleton } from "@/components/settings/settingsSectionSkeleton";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SETTINGS_PAGE,
  SETTINGS_SECTIONS,
} from "@/lib/constants/settingsLayout";

const PROFILE_CARDS = ["h-110", "h-40", "h-52"] as const;
const DISPLAY_CARDS = ["h-25"] as const;
const NON_DAILY_CARDS = ["h-27"] as const;

export default function Loading() {
  return (
    <div className={SETTINGS_PAGE}>
      <Skeleton className="h-8 w-36 lg:col-span-2 lg:h-9" />
      <div className="lg:sticky lg:top-8 lg:self-start">
        <SettingsNavSkeleton />
      </div>
      <div className={SETTINGS_SECTIONS}>
        <SettingsSectionSkeleton cards={PROFILE_CARDS} />
        <SettingsSectionSkeleton cards={DISPLAY_CARDS} />
        <SettingsSectionSkeleton cards={NON_DAILY_CARDS} />
      </div>
    </div>
  );
}
