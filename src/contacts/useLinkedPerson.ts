import type { NamedContact } from '../domain/people/index.ts';
import { useContacts } from './ContactsProvider.tsx';

/** 記念日に関連付けた人物。連絡先の削除や許可の変更で見つからなければ missing。関連付けは消さない。 */
export function useLinkedPerson(personId: string): NamedContact | 'loading' | 'missing' | undefined {
  const { contacts } = useContacts();
  if (personId === '') return undefined;
  if (contacts.status === 'loading') return 'loading';
  const person = contacts.status === 'ready' ? contacts.everyone.find((p) => p.id === personId) : undefined;
  return person ?? 'missing';
}
