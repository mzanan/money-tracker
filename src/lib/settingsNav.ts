export const SETTINGS_SLUGS = [
  "profile",
  "display",
  "non-daily",
  "assistant",
  "calendar",
  "privacy",
  "about",
  "accounts",
  "integrations",
  "import",
] as const;

export type SettingsSlug = (typeof SETTINGS_SLUGS)[number];

const LEGACY_TABS: Record<string, SettingsSlug> = {
  general: "profile",
  assistant: "assistant",
  accounts: "accounts",
  cash: "accounts",
  data: "import",
};

export function settingsHref(slug: SettingsSlug): string {
  return `/settings#${slug}`;
}

export function legacySettingsSlug(
  tab: string | undefined,
): SettingsSlug | null {
  return tab ? (LEGACY_TABS[tab] ?? null) : null;
}

export function activeSectionIndex({
  tops,
  offset,
  atBottom,
}: {
  tops: ReadonlyArray<number>;
  offset: number;
  atBottom: boolean;
}): number {
  if (tops.length === 0) return -1;
  if (atBottom) return tops.length - 1;
  let active = 0;
  tops.forEach((top, index) => {
    if (top <= offset) active = index;
  });
  return active;
}

export function hashSlug(
  hash: string,
  slugs: ReadonlyArray<SettingsSlug>,
): SettingsSlug | null {
  const id = hash.replace(/^#/, "");
  return slugs.find((slug) => slug === id) ?? null;
}
