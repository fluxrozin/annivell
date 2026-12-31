import Storage from 'expo-sqlite/kv-store';

import { parsePeopleIds } from './peopleIds.ts';

/** 印を付けた人の ID。保存場所を読めなければ例外を投げる。 */
export const readStoredPeople = (key: string): ReadonlySet<string> => parsePeopleIds(Storage.getItemSync(key));
