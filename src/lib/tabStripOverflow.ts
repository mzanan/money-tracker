export function tabStripNeedsCompact({
  rowWidth,
  leadingPadding,
  tabsWidth,
  actionsWidth,
  hiddenLabelWidth,
}: {
  rowWidth: number;
  leadingPadding: number;
  tabsWidth: number;
  actionsWidth: number;
  hiddenLabelWidth: number;
}): boolean {
  return (
    leadingPadding + tabsWidth + actionsWidth + hiddenLabelWidth > rowWidth
  );
}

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
