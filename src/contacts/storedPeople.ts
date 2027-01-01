import { useCallback } from 'react';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { useSaved } from '../settings/useSaved.ts';
import { readStoredPeople } from './readStoredPeople.ts';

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

/** 印を付けるか外す。保存できなければ false を返す */
export type MarkPeople = (ids: string | readonly string[], on: boolean) => boolean;

/** 通知しない人やお気に入りなど、印を付けた人の集まり。連絡先の ID だけをアプリ内に保存する。 */
export function useStoredPeople(key: string): readonly [
  people: ReadonlySet<string>, mark: MarkPeople, replace: (ids: readonly string[]) => void, unread: boolean,
] {
  const { s } = useSettings().i18n;
  const read = useCallback(() => readStoredPeople(key), [key]);
  const { value, unread, change, replace: replaceAll } = useSaved(key, read, format, NOBODY, s);
  const mark = useCallback<MarkPeople>((ids, on) => change((current) => marked(current, ids, on)), [change]);
  const replace = useCallback((ids: readonly string[]) => replaceAll(new Set(ids)), [replaceAll]);
  return [value, mark, replace, unread];
}
