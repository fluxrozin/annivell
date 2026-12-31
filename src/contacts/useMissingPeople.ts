import { useMemo } from 'react';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from './ContactsProvider.tsx';
import { useMarkedPeople } from './MarkedPeopleProvider.tsx';
import { usePeople } from './PeopleProvider.tsx';

const NOBODY: readonly string[] = [];

/** 記念日、記録、自分の指定に使っているのに、見つからない人の ID。連絡先を読めていない間は空。 */
export function useMissingPeople(): readonly string[] {
  const { contacts } = useContacts();
  const { everyone } = usePeople();
  const { selfId } = useMarkedPeople();
  const { anniversaries } = useAnniversaries();
  return useMemo(() => {
    if (contacts.status !== 'ready' || anniversaries.status !== 'ready') return NOBODY;
    const known = new Set(everyone.map((p) => p.id));
    const used = new Set([
      ...anniversaries.events.flatMap((e) => e.personIds),
      ...anniversaries.records.flatMap(({ owner }) => (owner.kind === 'person' ? [owner.id] : [])),
      ...(selfId === '' ? [] : [selfId]),
    ]);
    return [...used].filter((id) => !known.has(id));
  }, [contacts, anniversaries, everyone, selfId]);
}
