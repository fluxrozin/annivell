import type { BirthDate } from '../date/index.ts';

/** 誕生日の登録がない人も含む、連絡先の1人。 */
export type NamedContact = Readonly<{
  id: string;
  /** 連絡先の表記のまま。氏名がなければ undefined。 */
  name: string | undefined;
  organization: string | undefined;
  phoneticName: string | undefined;
  nickname: string | undefined;
  birth?: BirthDate | undefined;
}>;

/** 誕生日のある人 */
export type Person = NamedContact & Readonly<{ birth: BirthDate }>;

/** 画面と通知に出す名前。どれも登録がなければ undefined。 */
export function displayName(person: NamedContact, preferNickname: boolean): string | undefined {
  return (preferNickname ? person.nickname : undefined) ?? person.name ?? person.organization;
}

export type SortOrder = 'asc' | 'desc';

/** 同じ日付の中での並び：ふりがな（なければ氏名）、最後に ID で必ず一意に決める。 */
export function compareByName(a: NamedContact, b: NamedContact): number {
  return collator.compare(nameKey(a), nameKey(b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

const collator = new Intl.Collator('ja', { sensitivity: 'base', numeric: true });

function nameKey(p: NamedContact): string {
  return p.phoneticName ?? p.name ?? p.organization ?? '\uffff';
}
