import {
  CalendarIcon,
  CalendarOffIcon,
  EyeIcon,
  InfoIcon,
  RefreshCwIcon,
  ShieldIcon,
  SparklesIcon,
  UploadIcon,
  UserRoundIcon,
  WalletIcon,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import type { SettingsSlug } from "@/lib/settingsNav";

export type SettingsNavItem = {
  slug: SettingsSlug;
  label: string;
  hint: string;
  icon: LucideIcon;
};

type SettingsNavGroup = {
  label: string;
  items: ReadonlyArray<SettingsNavItem>;
};

export const SETTINGS_GROUPS: ReadonlyArray<SettingsNavGroup> = [
  {
    label: "General",
    items: [
      {
        slug: "profile",
        label: "Profile",
        hint: "Currencies and timezone for new entries.",
        icon: UserRoundIcon,
      },
      {
        slug: "display",
        label: "Display",
        hint: "How amounts are shown on account cards.",
        icon: EyeIcon,
      },
      {
        slug: "non-daily",
        label: "Non-daily expenses",
        hint: "Any expense whose merchant matches these names counts as non-daily and is kept out of the daily average.",
        icon: CalendarOffIcon,
      },
      {
        slug: "assistant",
        label: "Assistant",
        hint: "Model and API key for the chat assistant and image import.",
        icon: SparklesIcon,
      },
      {
        slug: "calendar",
        label: "Calendar feed",
        hint: "Show your reminders inside Google, iOS or Outlook calendar.",
        icon: CalendarIcon,
      },
      {
        slug: "privacy",
        label: "Privacy",
        hint: "Change your cookie choice anytime.",
        icon: ShieldIcon,
      },
      {
        slug: "about",
        label: "About",
        hint: "The build this app is running.",
        icon: InfoIcon,
      },
    ],
  },
  {
    label: "Accounts",
    items: [
      {
        slug: "accounts",
        label: "Accounts",
        hint: "Create, rename, remove or wipe an account.",
        icon: WalletIcon,
      },
      {
        slug: "integrations",
        label: "Integrations",
        hint: "Sync transactions automatically from connected accounts.",
        icon: RefreshCwIcon,
      },
      {
        slug: "import",
        label: "Data import",
        hint: "One-off import of a spreadsheet or CSV from any bank or wallet.",
        icon: UploadIcon,
      },
    ],
  },
];

export function settingsNavItem(slug: SettingsSlug): SettingsNavItem {
  const item = SETTINGS_GROUPS.flatMap((group) => group.items).find(
    (entry) => entry.slug === slug,
  );
  if (!item) throw new Error(`Unknown settings section: ${slug}`);
  return item;
}

export const SETTINGS_NAV_SLUGS: ReadonlyArray<SettingsSlug> =
  SETTINGS_GROUPS.flatMap((group) => group.items.map((item) => item.slug));
