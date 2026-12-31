/** 1つの選択を切り替える。 */
export function toggled(selected: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const next = new Set(selected);
  if (!next.delete(id)) next.add(id);
  return next;
}

export function allSelected(selected: ReadonlySet<string>, visible: readonly string[]): boolean {
  return visible.length > 0 && visible.every((id) => selected.has(id));
}

/** 今見えているものをすべて選ぶ。すべて選んでいれば外す。検索などで隠れているものの選択は変えない。 */
export function toggledAll(selected: ReadonlySet<string>, visible: readonly string[]): ReadonlySet<string> {
  const next = new Set(selected);
  const remove = allSelected(selected, visible);
  for (const id of visible) {
    if (remove) next.delete(id);
    else next.add(id);
  }
  return next;
}
