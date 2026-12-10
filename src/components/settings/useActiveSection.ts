"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  SETTINGS_PIN_MS,
  SETTINGS_SPY_OFFSET,
} from "@/lib/constants/settingsLayout";
import {
  activeSectionIndex,
  hashSlug,
  type SettingsSlug,
} from "@/lib/settingsNav";

export function useActiveSection(slugs: ReadonlyArray<SettingsSlug>) {
  const [active, setActive] = useState<SettingsSlug | null>(slugs[0] ?? null);
  const pin = useRef<{ slug: SettingsSlug; at: number } | null>(null);

  const pinSection = useCallback((slug: SettingsSlug) => {
    pin.current = { slug, at: performance.now() };
    setActive(slug);
  }, []);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      const tops = slugs.map(
        (slug) =>
          document.getElementById(slug)?.getBoundingClientRect().top ??
          Number.POSITIVE_INFINITY,
      );
      const root = document.documentElement;
      const atBottom =
        window.innerHeight + window.scrollY >= root.scrollHeight - 2;
      const index = activeSectionIndex({
        tops,
        offset: SETTINGS_SPY_OFFSET,
        atBottom,
      });
      setActive(index >= 0 ? slugs[index] : null);
    };
    const onScroll = () => {
      const pinned = pin.current;
      if (pinned && performance.now() - pinned.at < SETTINGS_PIN_MS) return;
      pin.current = null;
      if (!frame) frame = requestAnimationFrame(update);
    };
    const arriveFromHash = () => {
      const slug = hashSlug(window.location.hash, slugs);
      if (!slug) return;
      pinSection(slug);
      document.getElementById(slug)?.scrollIntoView();
    };

    update();
    arriveFromHash();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("hashchange", arriveFromHash);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("hashchange", arriveFromHash);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [slugs, pinSection]);

  return { active, pinSection };
}
