import Storage from 'expo-sqlite/kv-store';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { Strings } from '../i18n/strings.ts';
import { reportUnsaved } from './saveFailure.ts';

type Saved<T> = Readonly<{
  value: T;
  /** 保存済みの内容を読めていない。この間は上書きせず、value を予約やウィジェットに使ってはならない */
  unread: boolean;
}>;

/**
 * kv-store の key に保存する値。read と format は、描画のたびに作り直さないものを渡す。
 * 非同期の書き込みは順番が保証されず、続けて変えると古い値が残りうるので、同期で書く。
 */
export function useSaved<T>(key: string, read: () => T, format: (value: T) => string, initial: T, s: Strings): Saved<T> & Readonly<{
  /** 今の値をもとに変える。保存できなければ知らせて false を返すが、起動中の表示には反映する */
  change: (next: (current: T) => T) => boolean;
  /** すべて入れ替える。保存できなければ例外を投げ、元のまま残す */
  replace: (value: T) => void;
}> {
  const load = useCallback((fallback: T): Saved<T> => {
    try {
      return { value: read(), unread: false };
    } catch {
      return { value: fallback, unread: true };
    }
  }, [read]);
  const [saved, setSaved] = useState(() => load(initial));
  /** 次の描画を待たずに続けて変えても、前の変更を失わないためのもの */
  const latest = useRef(saved);
  const put = useCallback((next: Saved<T>) => {
    latest.current = next;
    setSaved(next);
  }, []);

  const change = useCallback((next: (current: T) => T): boolean => {
    const { value: current, unread } = latest.current.unread ? load(latest.current.value) : latest.current;
    const value = next(current);
    put({ value, unread });
    try {
      if (unread) throw new Error('The saved value has not been read');
      Storage.setItemSync(key, format(value));
      return true;
    } catch {
      reportUnsaved(s);
      return false;
    }
  }, [key, load, format, put, s]);

  const replace = useCallback((value: T) => {
    Storage.setItemSync(key, format(value));
    put({ value, unread: false });
  }, [key, format, put]);

  // アプリに戻ったときに、もう一度読む。
  useEffect(() => {
    if (!saved.unread) return undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !latest.current.unread) return;
      const again = load(latest.current.value);
      if (!again.unread) put(again);
    });
    return () => subscription.remove();
  }, [saved.unread, load, put]);

  return { ...saved, change, replace };
}
