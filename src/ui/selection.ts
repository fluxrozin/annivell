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
