"use client";

import { createStrictContext } from "./createStrictContext";
import { DeviceTimezoneProvider, useDeviceTimezone } from "./useDeviceTimezone";
import { useDeviceTimezoneCookie } from "./useDeviceTimezoneCookie";

import { todayInTz } from "@/lib/dates";
import type { ClientSettings } from "@/types/db";

const [SettingsValueProvider, useSettings] =
  createStrictContext<ClientSettings>("useSettings");

export { useSettings };

export function SettingsProvider({
  value,
  serverTimezone,
  children,
}: {
  value: ClientSettings;
  serverTimezone: string;
  children: React.ReactNode;
}) {
  useDeviceTimezoneCookie();
  return (
    <DeviceTimezoneProvider serverTimezone={serverTimezone}>
      <SettingsValueProvider value={value}>{children}</SettingsValueProvider>
    </DeviceTimezoneProvider>
  );
}

export function useTimezone(): string {
  const settings = useSettings();
  const deviceTimezone = useDeviceTimezone();
  return settings.timezone ?? deviceTimezone;
}

export function useToday(): string {
  return todayInTz(useTimezone());
}
