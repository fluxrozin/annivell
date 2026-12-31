/** 「連絡先」アプリで作ったリスト（家族、友人など）。members は連絡先の ID */
export type ContactList = Readonly<{ name: string; members: ReadonlySet<string> }>;

const collator = new Intl.Collator('ja', { sensitivity: 'base', numeric: true });

/** 名前順に並べる。iCloud と Google などに同じ名前のリストがあれば、1つにまとめる。 */
export function toLists(groups: readonly Readonly<{ name: string | null; members: readonly string[] }>[]): readonly ContactList[] {
  const lists = new Map<string, Set<string>>();
  for (const group of groups) {
    const name = group.name?.trim();
    if (!name) continue;
    const members = lists.get(name) ?? new Set();
    for (const id of group.members) members.add(id);
    lists.set(name, members);
  }
  return [...lists].map(([name, members]) => ({ name, members }))
    .sort((a, b) => collator.compare(a.name, b.name) || (a.name < b.name ? -1 : 1));
}

/** 1人も出せないリストを除く。 */
export const listsWithAnyOf = (lists: readonly ContactList[], people: readonly Readonly<{ id: string }>[]): readonly ContactList[] =>
  lists.filter(({ members }) => people.some(({ id }) => members.has(id)));
