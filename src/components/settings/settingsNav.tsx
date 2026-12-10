"use client";

import { ChevronRightIcon } from "lucide-react";

import {
  SETTINGS_GROUPS,
  SETTINGS_NAV_SLUGS,
} from "@/components/settings/settingsNavItems";
import { SignOutButton } from "@/components/settings/signOutButton";
import { useActiveSection } from "@/components/settings/useActiveSection";
import { IconCircle } from "@/components/ui/iconCircle";
import {
  SETTINGS_NAV,
  SETTINGS_NAV_GROUP,
  SETTINGS_NAV_ITEM,
  SETTINGS_NAV_LINK,
  SETTINGS_NAV_LIST,
} from "@/lib/constants/settingsLayout";
import { settingsHref } from "@/lib/settingsNav";
import { cn } from "@/lib/utils";

export function SettingsNav() {
  const { active: activeSlug, pinSection } =
    useActiveSection(SETTINGS_NAV_SLUGS);

  return (
    <nav aria-label="Settings sections" className={SETTINGS_NAV}>
      {SETTINGS_GROUPS.map((group) => (
        <div key={group.label} className={SETTINGS_NAV_GROUP}>
          <p className="text-muted-foreground px-4 text-xs font-medium lg:px-3">
            {group.label}
          </p>
          <ul className={SETTINGS_NAV_LIST}>
            {group.items.map(({ slug, label, icon: Icon }) => (
              <li key={slug}>
                <a
                  href={settingsHref(slug)}
                  aria-current={slug === activeSlug ? "location" : undefined}
                  onClick={() => pinSection(slug)}
                  className={cn(SETTINGS_NAV_ITEM, SETTINGS_NAV_LINK)}
                >
                  <IconCircle
                    tone="neutral"
                    size="xs"
                    className="lg:size-auto lg:bg-transparent lg:text-inherit"
                  >
                    <Icon className="size-4" />
                  </IconCircle>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium lg:font-normal">
                    {label}
                  </span>
                  <ChevronRightIcon className="text-muted-foreground size-4 lg:hidden" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="px-1 lg:hidden">
        <SignOutButton />
      </div>
    </nav>
  );
}
