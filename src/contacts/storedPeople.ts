import { useCallback, useMemo } from 'react';

import type { MarkKind } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useSaved } from '../settings/useSaved.ts';
import { readStoredPeople, STORAGE_KEYS } from './readStoredPeople.ts';

const NOBODY: ReadonlySet<string> = new Set();
const format = (people: ReadonlySet<string>): string => JSON.stringify([...people]);

function marked(current: ReadonlySet<string>, ids: string | readonly string[], on: boolean): ReadonlySet<string> {
  const next = new Set(current);
  for (const id of typeof ids === 'string' ? [ids] : ids) {
    if (on) next.add(id);
    else next.delete(id);
  }
  return next;
}

export type StoredPeople = Readonly<{
  people: ReadonlySet<string>;
  /** 保存してある人を読めていない */
  unread: boolean;
  /** 印を付けるか外す。保存できなければ false を返す */
  mark: (ids: string | readonly string[], on: boolean) => boolean;
  /** すべて入れ替える。保存できなければ例外を投げる */
  replace: (ids: readonly string[]) => void;
}>;

/** 通知しない人やお気に入りなど、印を付けた人の集まり。連絡先の ID だけをアプリ内に保存する。 */
export function useStoredPeople(kind: MarkKind | 'self'): StoredPeople {
  const { s } = useSettings().i18n;
  const read = useCallback(() => readStoredPeople(kind), [kind]);
  const { value, unread, change, replace: replaceAll } = useSaved(STORAGE_KEYS[kind], read, format, NOBODY, s);
  const mark = useCallback<StoredPeople['mark']>((ids, on) => change((current) => marked(current, ids, on)), [change]);
  const replace = useCallback((ids: readonly string[]) => replaceAll(new Set(ids)), [replaceAll]);
  return useMemo(() => ({ people: value, unread, mark, replace }), [value, unread, mark, replace]);
}
