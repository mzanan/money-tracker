export function lastByKey<T>(
  items: ReadonlyArray<T>,
  keyOf: (item: T) => string,
): T[] {
  return [...new Map(items.map((item) => [keyOf(item), item])).values()];
}

export function chunk<T>(items: ReadonlyArray<T>, size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export function moveItem<T>(items: ReadonlyArray<T>, active: T, over: T): T[] {
  const from = items.indexOf(active);
  const to = items.indexOf(over);
  if (from < 0 || to < 0 || from === to) return [...items];
  const next = [...items];
  next.splice(from, 1);
  next.splice(to, 0, active);
  return next;
}

export function neighborsOf<T>(
  items: ReadonlyArray<T>,
  item: T,
): { above: T | null; below: T | null } {
  const index = items.indexOf(item);
  return {
    above: index > 0 ? items[index - 1] : null,
    below: index >= 0 && index < items.length - 1 ? items[index + 1] : null,
  };
}

export function sameOrder<T>(a: ReadonlyArray<T>, b: ReadonlyArray<T>) {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}
