import Storage from 'expo-sqlite/kv-store';
import { useCallback, useState } from 'react';

import { parsePeopleIds } from './peopleIds.ts';

function load(key: string): ReadonlySet<string> {
  try {
    return parsePeopleIds(Storage.getItemSync(key));
  } catch {
    return new Set();
  }
}

/** 通知しない人やお気に入りなど、印を付けた人の集まり。連絡先の ID だけをアプリ内に保存する。 */
export function useStoredPeople(key: string): readonly [ReadonlySet<string>, (id: string, on: boolean) => void] {
  const [people, setPeople] = useState(() => load(key));
  const mark = useCallback((id: string, on: boolean) => {
    setPeople((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      // 保存できなくても、起動中の表示には反映する。
      Storage.setItemAsync(key, JSON.stringify([...next])).catch(() => {});
      return next;
    });
  }, [key]);
  return [people, mark];
}
