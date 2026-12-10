const EDGE_TOLERANCE = 1;
const SCROLL_STEP_RATIO = 0.8;

export function tabStripScrollEdges({
  scrollLeft,
  scrollWidth,
  clientWidth,
}: {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}): { canScrollBack: boolean; canScrollForward: boolean } {
  return {
    canScrollBack: scrollLeft > EDGE_TOLERANCE,
    canScrollForward: scrollLeft + clientWidth < scrollWidth - EDGE_TOLERANCE,
  };
}

export function tabStripScrollStep(clientWidth: number): number {
  return Math.max(1, Math.round(clientWidth * SCROLL_STEP_RATIO));
}

export const TAB_STRIP_REVEAL_MARGIN = 56;

export function tabStripRevealOffset({
  scrollLeft,
  clientWidth,
  scrollerLeft,
  itemLeft,
  itemWidth,
  margin = TAB_STRIP_REVEAL_MARGIN,
}: {
  scrollLeft: number;
  clientWidth: number;
  scrollerLeft: number;
  itemLeft: number;
  itemWidth: number;
  margin?: number;
}): number | null {
  const itemStart = itemLeft - scrollerLeft + scrollLeft;
  const itemEnd = itemStart + itemWidth;
  if (itemStart - margin < scrollLeft) return Math.max(0, itemStart - margin);
  if (itemEnd + margin > scrollLeft + clientWidth) {
    return itemEnd + margin - clientWidth;
  }
  return null;
}

export function carouselStartOffset({
  scrollLeft,
  scrollerLeft,
  paddingLeft,
  itemLeft,
}: {
  scrollLeft: number;
  scrollerLeft: number;
  paddingLeft: number;
  itemLeft: number;
}): number {
  return Math.max(0, scrollLeft + itemLeft - scrollerLeft - paddingLeft);
}

export function nearestCarouselItem(
  itemLefts: ReadonlyArray<number>,
  startEdge: number,
): number {
  let nearest = -1;
  let distance = Infinity;
  itemLefts.forEach((left, index) => {
    const next = Math.abs(left - startEdge);
    if (next < distance) {
      distance = next;
      nearest = index;
    }
  });
  return nearest;
}
