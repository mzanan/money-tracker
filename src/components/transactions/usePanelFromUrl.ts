"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function usePanelFromUrl(onCalendar: () => void) {
  const requested = useSearchParams().get("panel");
  const pathname = usePathname();

  useEffect(() => {
    if (requested !== "calendar") return;
    window.history.replaceState(null, "", pathname);
    onCalendar();
  }, [requested, onCalendar, pathname]);
}
