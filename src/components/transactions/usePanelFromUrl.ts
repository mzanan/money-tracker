"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { CALENDAR_PANEL, PANEL_PARAM } from "@/lib/constants/reminders";

export function usePanelFromUrl(onCalendar: () => void) {
  const requested = useSearchParams().get(PANEL_PARAM);
  const pathname = usePathname();

  useEffect(() => {
    if (requested !== CALENDAR_PANEL) return;
    window.history.replaceState(null, "", pathname);
    onCalendar();
  }, [requested, onCalendar, pathname]);
}
