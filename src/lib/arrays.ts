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
