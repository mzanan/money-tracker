"use client";

import { ASSISTANT_ENABLED } from "@/lib/featureFlags";

import { AssistantWidget } from "@/components/assistant/assistantWidget";

import { BaseCurrencyPicker } from "./baseCurrencyPicker";
import { Brand } from "./brand";
import { ReminderBell, type BellProps } from "./reminderBell";
import { ThemeToggle } from "./themeToggle";

export function Header({ bell }: { bell: BellProps }) {
  return (
    <header className="bg-background/75 h-header sticky top-0 z-10 flex items-center justify-between gap-1 px-3 backdrop-blur-xl sm:px-5 lg:hidden max-[22rem]:[&>a>span:first-child]:hidden">
      <Brand showBeta={false} />
      <div className="flex items-center gap-1">
        <BaseCurrencyPicker />
        {ASSISTANT_ENABLED && <AssistantWidget />}
        <ReminderBell {...bell} labeled={!ASSISTANT_ENABLED} />
        <ThemeToggle />
      </div>
    </header>
  );
}
