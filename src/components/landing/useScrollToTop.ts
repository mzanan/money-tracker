"use client";

import { usePathname } from "next/navigation";

import type { MouseEvent } from "react";

import { preferredScrollBehavior } from "@/lib/motion";

export function useScrollToTop() {
  const pathname = usePathname();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (pathname !== "/") return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: preferredScrollBehavior() });
  }

  return handleClick;
}
