"use client";

import { useEffect, useEffectEvent } from "react";
import { useSearchParams } from "next/navigation";

import { PANEL_PARAM } from "@/lib/constants/reminders";

export function usePanelFromUrl(
  panel: "calendar" | "add" | "scan",
  onOpen: () => void,
) {
  const requested = useSearchParams().get(PANEL_PARAM);
  const open = useEffectEvent(onOpen);

  useEffect(() => {
    if (requested !== panel) return;
    const url = new URL(window.location.href);
    url.searchParams.delete(PANEL_PARAM);
    window.history.replaceState(null, "", url);
    open();
  }, [requested, panel]);
}
