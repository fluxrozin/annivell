/** 1つの選択を切り替える。 */
export function toggled(selected: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(selected);
  if (!next.delete(id)) next.add(id);
  return next;
}

export function allSelected(selected: ReadonlySet<string>, visible: readonly string[]): boolean {
  return visible.length > 0 && visible.every((id) => selected.has(id));
}

/** 今見えているものをすべて選ぶ。すべて選んでいれば、検索などで隠れているものも含めて外す。 */
export function toggledAll(selected: ReadonlySet<string>, visible: readonly string[]): ReadonlySet<string> {
  return allSelected(selected, visible) ? new Set() : new Set([...selected, ...visible]);
}

/** 選んだうち、検索などで隠れている数。まとめて消す前に知らせる。 */
export function countOutOfSight(selected: ReadonlySet<string>, visible: readonly string[]): number {
  const shown = new Set(visible);
  return [...selected].filter((id) => !shown.has(id)).length;
}
