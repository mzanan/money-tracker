import type { ReactNode } from "react";

import { SettingsGroup } from "@/components/settings/settingsGroup";
import { settingsNavItem } from "@/components/settings/settingsNavItems";
import type { SettingsSlug } from "@/lib/settingsNav";

export function SettingsPanel({
  slug,
  children,
}: {
  slug: SettingsSlug;
  children: ReactNode;
}) {
  const { label, hint } = settingsNavItem(slug);

  return (
    <SettingsGroup id={slug} title={label} hint={hint}>
      {children}
    </SettingsGroup>
  );
}
