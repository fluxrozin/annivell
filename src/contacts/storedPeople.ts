import Storage from 'expo-sqlite/kv-store';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { reportUnsaved } from '../settings/saveFailure.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { readStoredPeople } from './readStoredPeople.ts';

/** 読めなければ空で始め、unread を true にする。 */
function load(key: string): Readonly<{ people: ReadonlySet<string>; unread: boolean }> {
  try {
    return { people: readStoredPeople(key), unread: false };
  } catch {
    return { people: new Set(), unread: true };
  }
}

function marked(current: ReadonlySet<string>, ids: string | readonly string[], on: boolean): ReadonlySet<string> {
  const next = new Set(current);
  for (const id of typeof ids === 'string' ? [ids] : ids) {
    if (on) next.add(id);
    else next.delete(id);
  }
  return next;
}

/** 通知しない人やお気に入りなど、印を付けた人の集まり。連絡先の ID だけをアプリ内に保存する。 */
export function useStoredPeople(key: string): readonly [
  people: ReadonlySet<string>, mark: (ids: string | readonly string[], on: boolean) => void, replace: (ids: readonly string[]) => void, unread: boolean,
] {
  const { s } = useSettings().i18n;
  const [loaded] = useState(() => load(key));
  const [people, setPeople] = useState(loaded.people);
  /** 保存済みの印を読めていない。この間は、空の集まりで上書きしない */
  const unread = useRef(loaded.unread);
  const [isUnread, setIsUnread] = useState(loaded.unread);
  const mark = useCallback((ids: string | readonly string[], on: boolean) => {
    if (unread.current) {
      try {
        const saved = readStoredPeople(key);
        unread.current = false;
        setIsUnread(false);
        setPeople(saved);
      } catch {
        setPeople((current) => marked(current, ids, on));
        reportUnsaved(s);
        return;
      }
    }
    setPeople((current) => {
      const next = marked(current, ids, on);
      // 保存できなくても、起動中の表示には反映する。
      Storage.setItemAsync(key, JSON.stringify([...next])).catch(() => reportUnsaved(s));
      return next;
    });
  }, [key, s]);
  /** すべて入れ替える。保存できなければ例外を投げ、元のまま残す。 */
  const replace = useCallback((ids: readonly string[]) => {
    Storage.setItemSync(key, JSON.stringify(ids));
    unread.current = false;
    setIsUnread(false);
    setPeople(new Set(ids));
  }, [key]);
  // アプリに戻ったときに、もう一度読む。
  useEffect(() => {
    if (!isUnread) return undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !unread.current) return;
      const again = load(key);
      if (again.unread) return;
      unread.current = false;
      setIsUnread(false);
      setPeople(again.people);
    });
    return () => subscription.remove();
  }, [isUnread, key]);
  return [people, mark, replace, isUnread];
}
