import { describe, expect, it } from "vitest";

import {
  TAB_STRIP_REVEAL_MARGIN,
  tabStripRevealOffset,
  tabStripScrollEdges,
  tabStripScrollStep,
} from "./tabStripOverflow";

describe("tabStripScrollEdges", () => {
  it("reports no scroll when content fits", () => {
    expect(
      tabStripScrollEdges({
        scrollLeft: 0,
        scrollWidth: 300,
        clientWidth: 300,
      }),
    ).toEqual({ canScrollBack: false, canScrollForward: false });
  });

  it("reports both directions in the middle", () => {
    expect(
      tabStripScrollEdges({
        scrollLeft: 100,
        scrollWidth: 800,
        clientWidth: 300,
      }),
    ).toEqual({ canScrollBack: true, canScrollForward: true });
  });

  it("treats a fractional end position as the end", () => {
    expect(
      tabStripScrollEdges({
        scrollLeft: 499.5,
        scrollWidth: 800,
        clientWidth: 300,
      }),
    ).toEqual({ canScrollBack: true, canScrollForward: false });
  });
});

describe("tabStripScrollStep", () => {
  it("scrolls most of the visible width", () => {
    expect(tabStripScrollStep(500)).toBe(400);
  });

  it("never returns zero", () => {
    expect(tabStripScrollStep(0)).toBe(1);
  });
});

describe("tabStripRevealOffset", () => {
  const base = { scrollLeft: 200, clientWidth: 300, scrollerLeft: 50 };
  const m = TAB_STRIP_REVEAL_MARGIN;

  it("leaves a visible tab alone", () => {
    expect(
      tabStripRevealOffset({ ...base, itemLeft: 50 + 70, itemWidth: 60 }),
    ).toBeNull();
  });

  it("scrolls back to a tab hidden on the left", () => {
    expect(
      tabStripRevealOffset({ ...base, itemLeft: 50 - 100, itemWidth: 60 }),
    ).toBe(100 - m);
  });

  it("scrolls forward to a tab hidden on the right", () => {
    expect(
      tabStripRevealOffset({ ...base, itemLeft: 50 + 400, itemWidth: 60 }),
    ).toBe(600 + 60 + m - 300);
  });

  it("never scrolls before the start", () => {
    expect(
      tabStripRevealOffset({ ...base, itemLeft: 50 - 190, itemWidth: 60 }),
    ).toBe(0);
  });

  it("honors a custom margin", () => {
    expect(
      tabStripRevealOffset({
        ...base,
        itemLeft: 50 - 100,
        itemWidth: 60,
        margin: 10,
      }),
    ).toBe(90);
  });
});
