import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { useStoredPeople } from './storedPeople.ts';

type Value = Readonly<{ favoritePeople: ReadonlySet<string>; setPersonFavorite: (id: string, favorite: boolean) => void }>;

const FavoritePeopleContext = createContext<Value | undefined>(undefined);

/** お気に入りの人物。連絡先は書き換えず、この iPhone の中だけに保存する。 */
export function FavoritePeopleProvider({ children }: { children: ReactNode }) {
  const [favoritePeople, setPersonFavorite] = useStoredPeople('favoritePeople');
  const value = useMemo(() => ({ favoritePeople, setPersonFavorite }), [favoritePeople, setPersonFavorite]);
  return <FavoritePeopleContext value={value}>{children}</FavoritePeopleContext>;
}

export function useFavoritePeople(): Value {
  const value = useContext(FavoritePeopleContext);
  if (!value) throw new Error('FavoritePeopleProvider is missing');
  return value;
}
