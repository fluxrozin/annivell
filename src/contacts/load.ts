import { Contact, ContactField, getPermissionsAsync, Group } from 'expo-contacts';

import { toLists, type ContactList } from './lists.ts';
import { toPeople, type LoadedPeople } from './toPeople.ts';

const FIELDS = [
  ContactField.FULL_NAME, ContactField.COMPANY, ContactField.PHONETIC_FAMILY_NAME, ContactField.PHONETIC_GIVEN_NAME,
  ContactField.NICKNAME, ContactField.BIRTHDAY, ContactField.NON_GREGORIAN_BIRTHDAY,
] as const;

export type ContactsState =
  | Readonly<{ status: 'loading' | 'undetermined' | 'denied' | 'error' }>
  | Readonly<{ status: 'ready'; limited: boolean; lists: readonly ContactList[] }> & LoadedPeople;

/** リストは絞り込みに使うだけなので、読めなければ、ないものとして一覧を出す。 */
async function loadLists(): Promise<readonly ContactList[]> {
  try {
    const groups = await Group.getAll();
    return toLists(await Promise.all(groups.map(async (group) => {
      const [name, contacts] = await Promise.all([group.getName(), group.getContacts()]);
      return { name, members: contacts.map(({ id }) => id) };
    })));
  } catch {
    return [];
  }
}

/** 連絡先を読む。画面がなくても使える。 */
export async function loadContacts(): Promise<ContactsState> {
  try {
    const permission = await getPermissionsAsync();
    if (!permission.granted) return { status: permission.canAskAgain ? 'undetermined' : 'denied' };
    const [details, lists] = await Promise.all([Contact.getAllDetails(FIELDS), loadLists()]);
    return { status: 'ready', limited: permission.accessPrivileges === 'limited', lists, ...toPeople(details) };
  } catch {
    return { status: 'error' };
  }
}
