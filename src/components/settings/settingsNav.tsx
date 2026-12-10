"use client";

import { ChevronRightIcon } from "lucide-react";

import {
  SETTINGS_GROUPS,
  SETTINGS_NAV_SLUGS,
} from "@/components/settings/settingsNavItems";
import { SignOutButton } from "@/components/settings/signOutButton";
import { useActiveSection } from "@/components/settings/useActiveSection";
import { IconCircle } from "@/components/ui/iconCircle";
import { settingsHref } from "@/lib/settingsNav";

const GROUP_LIST =
  "bg-card shadow-card ring-border/60 rounded-card divide-border/70 divide-y ring-1 lg:divide-y-0 lg:bg-transparent lg:shadow-none lg:ring-0";

const ITEM =
  "group flex items-center gap-3 px-4 py-3 transition-colors lg:rounded-inset lg:px-3 lg:py-2 lg:text-muted-foreground lg:hover:bg-surface-2/60 lg:hover:text-foreground lg:aria-[current=location]:bg-surface-2 lg:aria-[current=location]:text-foreground";

export function SettingsNav() {
  const { active: activeSlug, pinSection } =
    useActiveSection(SETTINGS_NAV_SLUGS);

  return (
    <nav aria-label="Settings sections" className="grid gap-6 lg:gap-5">
      {SETTINGS_GROUPS.map((group) => (
        <div key={group.label} className="grid gap-2 lg:gap-1">
          <p className="text-muted-foreground px-4 text-xs font-medium lg:px-3">
            {group.label}
          </p>
          <ul className={GROUP_LIST}>
            {group.items.map(({ slug, label, icon: Icon }) => (
              <li key={slug}>
                <a
                  href={settingsHref(slug)}
                  aria-current={slug === activeSlug ? "location" : undefined}
                  onClick={() => pinSection(slug)}
                  className={ITEM}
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
