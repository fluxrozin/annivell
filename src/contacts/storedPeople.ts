import Storage from 'expo-sqlite/kv-store';
import { useCallback, useState } from 'react';

import { reportUnsaved } from '../settings/saveFailure.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { parsePeopleIds } from './peopleIds.ts';

function load(key: string): ReadonlySet<string> {
  try {
    return parsePeopleIds(Storage.getItemSync(key));
  } catch {
    return new Set();
  }
}

/** 通知しない人やお気に入りなど、印を付けた人の集まり。連絡先の ID だけをアプリ内に保存する。 */
export function useStoredPeople(key: string): readonly [
  people: ReadonlySet<string>, mark: (ids: string | readonly string[], on: boolean) => void, replace: (ids: readonly string[]) => void,
] {
  const { s } = useSettings().i18n;
  const [people, setPeople] = useState(() => load(key));
  const mark = useCallback((ids: string | readonly string[], on: boolean) => {
    setPeople((current) => {
      const next = new Set(current);
      for (const id of typeof ids === 'string' ? [ids] : ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      // 保存できなくても、起動中の表示には反映する。
      Storage.setItemAsync(key, JSON.stringify([...next])).catch(() => reportUnsaved(s));
      return next;
    });
  }, [key, s]);
  /** すべて入れ替える。保存できなければ例外を投げ、元のまま残す。 */
  const replace = useCallback((ids: readonly string[]) => {
    Storage.setItemSync(key, JSON.stringify(ids));
    setPeople(new Set(ids));
  }, [key]);
  return [people, mark, replace];
}
