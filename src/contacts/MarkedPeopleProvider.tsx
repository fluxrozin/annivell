import { createContext, useContext, useMemo, type ReactNode } from 'react';

import type { MarkedPeople } from '../backup/format.ts';
import type { Person } from '../domain/people/index.ts';
import { usePeople } from './PeopleProvider.tsx';
import { useStoredPeople } from './storedPeople.ts';

type Value = Readonly<{
  favoritePeople: ReadonlySet<string>;
  setPersonFavorite: (ids: string | readonly string[], favorite: boolean) => void;
  /** 誕生日と生年月日の一覧に出さず、誕生日も通知しない人 */
  hiddenPeople: ReadonlySet<string>;
  setPersonHidden: (ids: string | readonly string[], hidden: boolean) => void;
  /** バックアップの内容に入れ替える。保存できなければ例外を投げる */
  replaceMarkedPeople: (people: Pick<MarkedPeople, 'favorite' | 'hidden' | 'self'>) => void;
  /** 自分として選んだ人の ID。空文字なら選んでいない */
  selfId: string;
  setSelfId: (id: string) => void;
}>;

const NOBODY_ID = '';
const MarkedPeopleContext = createContext<Value | undefined>(undefined);

/** お気に入りの人と、非表示の人。連絡先は書き換えず、この iPhone の中だけに保存する。 */
export function MarkedPeopleProvider({ children }: { children: ReactNode }) {
  const [favoritePeople, setPersonFavorite, replaceFavorites] = useStoredPeople('favoritePeople');
  const [hiddenPeople, setPersonHidden, replaceHidden] = useStoredPeople('hiddenPeople');
  const [self, markSelf, replaceSelf] = useStoredPeople('selfPerson'); // 1人まで
  const selfId = [...self][0] ?? NOBODY_ID;
  const value = useMemo(
    () => ({
      favoritePeople, setPersonFavorite, hiddenPeople, setPersonHidden, selfId,
      setSelfId: (id: string) => {
        if (selfId !== NOBODY_ID) markSelf(selfId, false);
        if (id !== NOBODY_ID) markSelf(id, true);
      },
      replaceMarkedPeople: ({ favorite, hidden, self: next }: Pick<MarkedPeople, 'favorite' | 'hidden' | 'self'>) => {
        replaceFavorites(favorite);
        replaceHidden(hidden);
        replaceSelf(next === NOBODY_ID ? [] : [next]);
      },
    }),
    [favoritePeople, setPersonFavorite, replaceFavorites, hiddenPeople, setPersonHidden, replaceHidden, selfId, markSelf, replaceSelf],
  );
  return <MarkedPeopleContext value={value}>{children}</MarkedPeopleContext>;
}

export function useMarkedPeople(): Value {
  const value = useContext(MarkedPeopleContext);
  if (!value) throw new Error('MarkedPeopleProvider is missing');
  return value;
}

/** 誕生日のある人を、一覧に出す人と非表示の人に分ける。 */
export function useListedPeople(): Readonly<{ listed: readonly Person[]; hidden: readonly Person[] }> {
  const { people } = usePeople();
  const { hiddenPeople } = useMarkedPeople();
  return useMemo(() => ({
    listed: people.filter((p) => !hiddenPeople.has(p.id)),
    hidden: people.filter((p) => hiddenPeople.has(p.id)),
  }), [people, hiddenPeople]);
}
