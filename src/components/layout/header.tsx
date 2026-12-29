"use client";

import { ASSISTANT_ENABLED } from "@/lib/featureFlags";

import { AssistantWidget } from "@/components/assistant/assistantWidget";

import { BaseCurrencyPicker } from "./baseCurrencyPicker";
import { Brand } from "./brand";
import { ReminderBell, type BellProps } from "./reminderBell";
import { ThemeToggle } from "./themeToggle";

export function Header({ bell }: { bell: BellProps }) {
  return (
    <header className="bg-background/75 h-header sticky top-0 z-10 flex items-center justify-between gap-2 px-5 backdrop-blur-xl lg:hidden">
      <Brand />
      <div className="flex items-center gap-1">
        <BaseCurrencyPicker />
        {ASSISTANT_ENABLED && <AssistantWidget />}
        <ReminderBell {...bell} />
        <ThemeToggle />
      </div>
    </header>
  );
}
