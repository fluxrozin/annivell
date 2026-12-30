type NonEmpty<T> = [T, ...T[]];

/** 並びを保ったまま、連続する同じキーをまとめる。 */
export function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): [string, NonEmpty<T>][] {
  const groups: [string, NonEmpty<T>][] = [];
  for (const item of items) {
    const key = keyOf(item);
    const last = groups.at(-1);
    if (last?.[0] === key) last[1].push(item);
    else groups.push([key, [item]]);
  }
  return groups;
}
