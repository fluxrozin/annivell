import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { toPerson, type LocalPerson, type NamedContact, type Person } from '../domain/people/index.ts';
import { useContacts } from './ContactsProvider.tsx';

type Value = Readonly<{
  /** 誕生日のある人 */
  people: readonly Person[];
  /** 誕生日のない連絡先も含む全員 */
  everyone: readonly NamedContact[];
}>;

const NOBODY: readonly LocalPerson[] = [];
const PeopleContext = createContext<Value | undefined>(undefined);

/** 連絡先の人と、アプリで追加した人を合わせる。連絡先を読めていない間は、追加した人だけになる。 */
export function PeopleProvider({ children }: { children: ReactNode }) {
  const { contacts } = useContacts();
  const { anniversaries } = useAnniversaries();
  const stored = anniversaries.status === 'ready' ? anniversaries.people : NOBODY;
  const value = useMemo((): Value => {
    const local = stored.map(toPerson);
    return contacts.status === 'ready'
      ? { people: [...contacts.people, ...local], everyone: [...contacts.everyone, ...local] }
      : { people: local, everyone: local };
  }, [contacts, stored]);
  return <PeopleContext value={value}>{children}</PeopleContext>;
}

export function usePeople(): Value {
  const value = useContext(PeopleContext);
  if (!value) throw new Error('PeopleProvider is missing');
  return value;
}
