"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";

import { CAROUSEL_SETTLE_MS } from "@/lib/constants/accountCards";
import { nearestCarouselItem } from "@/lib/tabStripOverflow";

export function useCarouselSelect({
  scrollerRef,
  contentRef,
  enabled,
  selected,
  onSelect,
}: {
  scrollerRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  enabled: boolean;
  selected: string;
  onSelect: (source: string) => void;
}) {
  const settle = useEffectEvent(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return;
    const items = Array.from(
      content.querySelectorAll<HTMLElement>("[data-carousel-item]"),
    );
    const startEdge =
      scroller.getBoundingClientRect().left +
      (parseFloat(getComputedStyle(scroller).paddingLeft) || 0);
    const index = nearestCarouselItem(
      items.map((item) => item.getBoundingClientRect().left),
      startEdge,
    );
    const next = items[index]?.dataset.carouselItem;
    if (next && next !== selected) onSelect(next);
  });

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function onScroll() {
      clearTimeout(timer);
      timer = setTimeout(settle, CAROUSEL_SETTLE_MS);
    }
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      scroller.removeEventListener("scroll", onScroll);
    };
  }, [scrollerRef, enabled]);
}
