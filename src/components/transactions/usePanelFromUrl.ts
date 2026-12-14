"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function usePanelFromUrl(onCalendar: () => void) {
  const requested = useSearchParams().get("panel");
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (requested !== "calendar") return;
    onCalendar();
    router.replace(pathname, { scroll: false });
  }, [requested, onCalendar, pathname, router]);
}
