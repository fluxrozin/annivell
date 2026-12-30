import type { BirthDate } from '../date/index.ts';

export type Person = Readonly<{
  id: string;
  /** 連絡先の表記のまま。氏名がなければ undefined。 */
  name: string | undefined;
  organization: string | undefined;
  phoneticName: string | undefined;
  nickname: string | undefined;
  birth: BirthDate;
}>;

export type SortOrder = 'asc' | 'desc';

/** 同じ日付の中での並び：ふりがな（なければ表示名）、最後に ID で必ず一意に決める。 */
export function compareByName(a: Person, b: Person): number {
  return collator.compare(nameKey(a), nameKey(b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

const collator = new Intl.Collator('ja', { sensitivity: 'base', numeric: true });

function nameKey(p: Person): string {
  return p.phoneticName ?? p.name ?? p.organization ?? '\uffff';
}
