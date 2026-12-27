"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOutIcon } from "lucide-react";

import { ASSISTANT_ENABLED } from "@/lib/featureFlags";
import { isActivePath } from "@/lib/nav";
import { cn } from "@/lib/utils";

import { AssistantWidget } from "@/components/assistant/assistantWidget";
import { Button } from "@/components/ui/button";

import { BaseCurrencyPicker } from "./baseCurrencyPicker";
import { Brand } from "./brand";
import { ReminderBell } from "./reminderBell";
import { NAV_ITEMS } from "./navItems";
import { ThemeToggle } from "./themeToggle";
import { useSignOut } from "./useSignOut";

export function Sidebar({ reminderCount }: { reminderCount: number }) {
  const pathname = usePathname();
  const handleSignOut = useSignOut();

  return (
    <aside className="bg-sidebar text-sidebar-foreground border-sidebar-border w-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col border-r px-4 py-6 lg:flex">
      <div className="px-2">
        <Brand />
      </div>

      <nav aria-label="Primary" className="mt-10 grid gap-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-300",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
              )}
            >
              <Icon className="size-[18px]" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto grid gap-4 px-1">
        <div className="hidden items-center justify-between gap-2 has-[button]:flex">
          <span className="text-muted-foreground text-xs">Currency</span>
          <BaseCurrencyPicker />
        </div>
        <div className="border-sidebar-border flex items-center justify-between gap-1 border-t pt-4">
          <div className="flex items-center gap-0.5">
            {ASSISTANT_ENABLED && <AssistantWidget />}
            <ReminderBell count={reminderCount} />
            <ThemeToggle />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="text-muted-foreground"
          >
            <LogOutIcon />
            Sign out
          </Button>
        </div>
      </div>
    </aside>
  );
}
