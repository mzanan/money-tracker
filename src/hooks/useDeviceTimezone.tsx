"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

import { getDeviceTimezone, subscribeDeviceTimezone } from "@/lib/dates";

const ServerTimezoneContext = createContext("UTC");

export function DeviceTimezoneProvider({
  serverTimezone,
  children,
}: {
  serverTimezone: string;
  children: React.ReactNode;
}) {
  return (
    <ServerTimezoneContext.Provider value={serverTimezone}>
      {children}
    </ServerTimezoneContext.Provider>
  );
}

export function useDeviceTimezone(): string {
  const serverTimezone = useContext(ServerTimezoneContext);
  return useSyncExternalStore(
    subscribeDeviceTimezone,
    getDeviceTimezone,
    () => serverTimezone,
  );
}
