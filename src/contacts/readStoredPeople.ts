import Storage from 'expo-sqlite/kv-store';

import type { MarkedPeople } from '../backup/format.ts';
import { parsePeopleIds } from './peopleIds.ts';

/** 印を付けた人の ID。保存場所を読めなければ例外を投げる。 */
export const readStoredPeople = (key: string): ReadonlySet<string> => parsePeopleIds(Storage.getItemSync(key));

/** 保存してある印のすべて。1つでも読めなければ例外を投げる。 */
export function readMarkedPeople(): MarkedPeople {
  const read = (key: string) => [...readStoredPeople(key)];
  return {
    favorite: read('favoritePeople'), hidden: read('hiddenPeople'), muted: read('mutedPeople'),
    growth: read('growthPeople'), unluckyMen: read('unluckyMen'), unluckyWomen: read('unluckyWomen'),
    self: read('selfPerson')[0] ?? '',
  };
}
