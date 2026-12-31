import type { NamedContact } from '../domain/people/index.ts';
import { useContacts } from './ContactsProvider.tsx';
import { usePeople } from './PeopleProvider.tsx';

export type LinkedPerson = Readonly<{ id: string; person: NamedContact | 'loading' | 'missing' }>;

/** 関連付けた人物。連絡先の削除や許可の変更で見つからなければ missing。関連付けは消さない。 */
export function useLinkedPeople(ids: readonly string[]): readonly LinkedPerson[] {
  const { contacts } = useContacts();
  const { everyone } = usePeople();
  return ids.map((id) => ({
    id, person: everyone.find((p) => p.id === id) ?? (contacts.status === 'loading' ? 'loading' : 'missing'),
  }));
}
