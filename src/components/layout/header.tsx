"use client";

import { usePathname } from "next/navigation";
import { isActivePath } from "@/lib/nav";
import { NAV_ITEMS } from "./navItems";
import { ASSISTANT_ENABLED } from "@/lib/featureFlags";

import { AssistantWidget } from "@/components/assistant/assistantWidget";

import { BaseCurrencyPicker } from "./baseCurrencyPicker";
import { Brand } from "./brand";
import { ReminderBell, type BellProps } from "./reminderBell";
import { ThemeToggle } from "./themeToggle";

export function Header({ bell }: { bell: BellProps }) {
  const path = usePathname();
  return (
    <header className="bg-background/75 h-header sticky top-0 z-10 backdrop-blur-xl">
      <div className="mx-auto flex h-full w-full max-w-xl items-center justify-between gap-1 px-3 sm:px-4 lg:max-w-6xl lg:px-10">
        <div className="lg:hidden">
          <Brand showBeta={false} />
        </div>
        <span className="hidden font-semibold lg:block">
          {NAV_ITEMS.find((item) => isActivePath(path, item.href))?.label}
        </span>
        <div className="flex items-center gap-1">
          <BaseCurrencyPicker labeled />
          {ASSISTANT_ENABLED && <AssistantWidget />}
          <ReminderBell {...bell} />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
