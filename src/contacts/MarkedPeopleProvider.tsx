import { createContext, useContext, useMemo, type ReactNode } from 'react';

import type { Person } from '../domain/people/index.ts';
import { useContacts } from './ContactsProvider.tsx';
import { useStoredPeople } from './storedPeople.ts';

type Value = Readonly<{
  favoritePeople: ReadonlySet<string>;
  setPersonFavorite: (ids: string | readonly string[], favorite: boolean) => void;
  /** 誕生日と生年月日の一覧に出さず、誕生日も通知しない人 */
  hiddenPeople: ReadonlySet<string>;
  setPersonHidden: (ids: string | readonly string[], hidden: boolean) => void;
  /** バックアップの内容に入れ替える。保存できなければ例外を投げる */
  replaceMarkedPeople: (favorite: readonly string[], hidden: readonly string[]) => void;
}>;

const MarkedPeopleContext = createContext<Value | undefined>(undefined);

/** お気に入りの人と、非表示の人。連絡先は書き換えず、この iPhone の中だけに保存する。 */
export function MarkedPeopleProvider({ children }: { children: ReactNode }) {
  const [favoritePeople, setPersonFavorite, replaceFavorites] = useStoredPeople('favoritePeople');
  const [hiddenPeople, setPersonHidden, replaceHidden] = useStoredPeople('hiddenPeople');
  const value = useMemo(
    () => ({
      favoritePeople, setPersonFavorite, hiddenPeople, setPersonHidden,
      replaceMarkedPeople: (favorite: readonly string[], hidden: readonly string[]) => {
        replaceFavorites(favorite);
        replaceHidden(hidden);
      },
    }),
    [favoritePeople, setPersonFavorite, replaceFavorites, hiddenPeople, setPersonHidden, replaceHidden],
  );
  return <MarkedPeopleContext value={value}>{children}</MarkedPeopleContext>;
}

export function useMarkedPeople(): Value {
  const value = useContext(MarkedPeopleContext);
  if (!value) throw new Error('MarkedPeopleProvider is missing');
  return value;
}

const NOBODY: readonly Person[] = [];

/** 誕生日のある人を、一覧に出す人と非表示の人に分ける。連絡先を読めていない間は、どちらも空。 */
export function useListedPeople(): Readonly<{ listed: readonly Person[]; hidden: readonly Person[] }> {
  const { contacts } = useContacts();
  const { hiddenPeople } = useMarkedPeople();
  const people = contacts.status === 'ready' ? contacts.people : NOBODY;
  return useMemo(() => ({
    listed: people.filter((p) => !hiddenPeople.has(p.id)),
    hidden: people.filter((p) => hiddenPeople.has(p.id)),
  }), [people, hiddenPeople]);
}
