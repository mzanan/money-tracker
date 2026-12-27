"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { DrawerClose } from "@/components/ui/drawer";
import { settingsHref, type SettingsSlug } from "@/lib/settingsNav";

export function PanelSettingsLink({
  section,
  children,
}: {
  section: SettingsSlug;
  children: ReactNode;
}) {
  return (
    <DrawerClose
      nativeButton={false}
      className="text-foreground text-sm font-medium underline"
      render={
        <Link
          replace
          href={settingsHref(section)}
          onNavigate={() =>
            window.history.replaceState(null, "", window.location.href)
          }
        />
      }
    >
      {children}
    </DrawerClose>
  );
}
