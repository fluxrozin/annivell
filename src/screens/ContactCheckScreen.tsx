import { Stack, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Alert } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { openContact } from '../contacts/useContactMethods.ts';
import { checkContacts } from '../domain/insights/index.ts';
import { isLocalPerson, type NamedContact } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { ContactsMessage } from '../ui/ContactsMessage.tsx';
import { personName } from '../ui/format.ts';
import { ListRow } from '../ui/ListRow.tsx';
import { SectionedList } from '../ui/SectionedList.tsx';
import { useTabPaths } from '../ui/useTabPaths.ts';

type Row = Readonly<{ key: string; contact: NamedContact }>;

/** 生年がない、西暦で読めない、同じ名前がある人を一覧にする。直すのは iOS の連絡先の画面で行う。 */
export function ContactCheckScreen() {
  const router = useRouter();
  const paths = useTabPaths();
  const { contacts } = useContacts();
  const { everyone } = usePeople();
  const { settings: { preferNickname }, i18n } = useSettings();
  const { s } = i18n;
  const unsupported = contacts.status === 'ready' ? contacts.unsupported : undefined;
  const sections = useMemo(() => {
    const { noYear, duplicates } = checkContacts(everyone);
    const rows = (kind: string, people: readonly NamedContact[]): Row[] => people.map((contact) => ({ key: `${kind}-${contact.id}`, contact }));
    return [
      { key: 'unsupported', title: s.checkUnsupported, data: rows('unsupported', unsupported ?? []) },
      { key: 'duplicates', title: s.checkDuplicates, data: rows('duplicates', duplicates.flat()) },
      { key: 'noYear', title: s.checkNoYear, data: rows('noYear', noYear) },
    ].filter(({ data }) => data.length > 0);
  }, [everyone, unsupported, s]);
  const open = (id: string) => (isLocalPerson(id)
    ? router.push({ pathname: paths.person, params: { id } })
    : void openContact(id, s.close).catch(() => Alert.alert(s.openFailed)));
  return (
    <>
      {contacts.status !== 'ready'
        ? <ContactsMessage status={contacts.status} permissionTitle={s.permissionTitle} deniedBody={s.deniedBody} />
        : (
          <SectionedList
            sections={sections}
            keyOf={({ key }) => key}
            renderItem={({ contact }) => (
              <ListRow
                title={personName(contact, preferNickname, s)}
                detail={[contact.birth && (contact.birth.year === undefined ? i18n.monthDay(contact.birth) : i18n.fullDate({ ...contact.birth, year: contact.birth.year })), isLocalPerson(contact.id) && s.addedInApp].filter(Boolean).join(' · ') || contact.organization}
                onPress={() => open(contact.id)}
              />
            )}
            empty={{ title: s.nothingToCheck, body: s.contactCheckNote }}
            footer={sections.length === 0 ? undefined : [s.contactCheckNote, sections.some(({ key }) => key === 'duplicates') && s.checkDuplicatesNote].filter(Boolean).join('\n')}
          />
        )}
      <Stack.Screen options={{ title: s.contactCheck }} />
    </>
  );
}
