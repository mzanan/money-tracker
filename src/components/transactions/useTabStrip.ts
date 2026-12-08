"use client";

import { useTabStripOverflow } from "./useTabStripOverflow";
import { useTabStripScroll } from "./useTabStripScroll";

export function useTabStrip({
  selected,
  tabs,
}: {
  selected: string;
  tabs: string[];
}) {
  const overflow = useTabStripOverflow();
  const scroll = useTabStripScroll({
    scrollerRef: overflow.scrollerRef,
    contentRef: overflow.contentRef,
    selected,
    tabs,
  });
  return { ...overflow, scroll };
}
