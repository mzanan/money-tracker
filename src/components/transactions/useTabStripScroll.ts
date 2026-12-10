"use client";

import { useEffect, useState, type RefObject } from "react";

import { preferredScrollBehavior } from "@/lib/motion";
import {
  carouselStartOffset,
  tabStripRevealOffset,
  tabStripScrollEdges,
  tabStripScrollStep,
} from "@/lib/tabStripOverflow";

export function useTabStripScroll({
  scrollerRef,
  contentRef,
  selected,
  tabs,
  carousel = false,
}: {
  scrollerRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  selected: string;
  tabs: string[];
  carousel?: boolean;
}) {
  const tabsSignature = tabs.join("\u0000");
  const [edges, setEdges] = useState({
    canScrollBack: false,
    canScrollForward: false,
  });

  useEffect(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return;

    function update() {
      if (!scroller) return;
      const next = tabStripScrollEdges(scroller);
      setEdges((prev) =>
        prev.canScrollBack === next.canScrollBack &&
        prev.canScrollForward === next.canScrollForward
          ? prev
          : next,
      );
    }

    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    observer.observe(content);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [scrollerRef, contentRef]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const tab = contentRef.current?.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]',
    );
    if (!scroller || !tab) return;
    const item = (tab.parentElement ?? tab).getBoundingClientRect();
    const scrollerLeft = scroller.getBoundingClientRect().left;
    const target = carousel
      ? carouselStartOffset({
          scrollLeft: scroller.scrollLeft,
          scrollerLeft,
          paddingLeft: parseFloat(getComputedStyle(scroller).paddingLeft) || 0,
          itemLeft: item.left,
        })
      : tabStripRevealOffset({
          scrollLeft: scroller.scrollLeft,
          clientWidth: scroller.clientWidth,
          scrollerLeft,
          itemLeft: item.left,
          itemWidth: item.width,
        });
    if (target !== null && Math.abs(target - scroller.scrollLeft) > 1) {
      scroller.scrollTo({ left: target, behavior: preferredScrollBehavior() });
    }
  }, [scrollerRef, contentRef, selected, tabsSignature, carousel]);

  function scrollBy(direction: 1 | -1) {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({
      left: direction * tabStripScrollStep(scroller.clientWidth),
      behavior: preferredScrollBehavior(),
    });
  }

  return {
    ...edges,
    scrollBack: () => scrollBy(-1),
    scrollForward: () => scrollBy(1),
  };
}
