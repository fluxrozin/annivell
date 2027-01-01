import Storage from 'expo-sqlite/kv-store';

import { forEachMark, type MarkedPeople, type MarkKind } from '../domain/people/index.ts';
import { parsePeopleIds } from './peopleIds.ts';

/** 保存場所での名前。変えると、保存済みの印を読めなくなる。 */
export const STORAGE_KEYS: Readonly<Record<MarkKind | 'self', string>> = {
  favorite: 'favoritePeople', hidden: 'hiddenPeople', muted: 'mutedPeople', growth: 'growthPeople',
  unluckyMen: 'unluckyMen', unluckyWomen: 'unluckyWomen', self: 'selfPerson',
};

/** 印を付けた人の ID。保存場所を読めなければ例外を投げる。 */
export const readStoredPeople = (kind: MarkKind | 'self'): ReadonlySet<string> => parsePeopleIds(Storage.getItemSync(STORAGE_KEYS[kind]));

/** 保存してある印のすべて。1つでも読めなければ例外を投げる。 */
export const readMarkedPeople = (): MarkedPeople =>
  ({ ...forEachMark((kind) => [...readStoredPeople(kind)]), self: [...readStoredPeople('self')][0] ?? '' });
