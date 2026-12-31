import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { compareByName, searchPeople, type NamedContact } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Avatar } from './Avatar.tsx';
import { ContactsMessage } from './ContactsMessage.tsx';
import { personName } from './format.ts';
import { ListRow } from './ListRow.tsx';
import { Group, InputRow } from './Rows.tsx';
import { SectionedList } from './SectionedList.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

type Props = Readonly<{
  title?: string;
  /** 選べない人 */
  exclude?: readonly string[];
  onCancel: () => void;
  onPick: (person: NamedContact) => void;
}>;

const NOBODY: readonly string[] = [];

/** 人物を1人選ぶ。誕生日のない連絡先も選べる。今の画面に重ねて開く。 */
export function PersonPicker({ title, exclude = NOBODY, onCancel, onPick }: Props) {
  const { contacts } = useContacts();
  const { settings, i18n: { s } } = useSettings();
  const theme = useTheme();
  const { space, avatar } = useTextScale();
  const [query, setQuery] = useState('');
  const { everyone } = usePeople();
  const sorted = useMemo(() => everyone.filter((p) => !exclude.includes(p.id)).sort(compareByName), [everyone, exclude]);
  const limited = contacts.status === 'ready' && contacts.limited;
  const found = useMemo(() => searchPeople(sorted, query), [sorted, query]);

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onCancel}>
      <View style={[styles.screen, { backgroundColor: theme.background }]}>
        <View style={[styles.bar, { paddingVertical: space(8) }]}>
          <Pressable accessibilityRole="button" onPress={onCancel} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
            <Text style={[styles.action, { color: theme.accent }]}>{s.cancel}</Text>
          </Pressable>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{title ?? s.choosePerson}</Text>
        </View>
        {contacts.status !== 'ready' && everyone.length === 0
          ? <ContactsMessage status={contacts.status} permissionTitle={s.linkPermissionTitle} deniedBody={s.linkDeniedBody} />
          : (
            <>
              <View style={styles.search}>
                <Group>
                  <InputRow
                    name={s.searchPlaceholder} placeholder={s.searchPlaceholder} value={query} onChangeText={setQuery}
                    autoCapitalize="none" autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search"
                  />
                </Group>
              </View>
              <SectionedList
                sections={found.length === 0 ? [] : [{ key: 'people', title: '', data: found }]}
                keyOf={(person) => person.id}
                renderItem={(person) => (
                  <ListRow
                    leading={settings.showContactPhotos && <Avatar person={person} size={avatar(44)} showPhoto />}
                    title={personName(person, settings.preferNickname, s)}
                    detail={person.phoneticName}
                    onPress={() => onPick(person)}
                  />
                )}
                empty={{
                  ...(sorted.length === 0
                    ? { title: s.noContactsTitle, body: s.noContactsBody }
                    : { title: s.noResultsTitle, body: s.noPersonFoundBody }),
                  note: limited ? s.limitedNote : undefined,
                }}
                footer={limited && found.length > 0 ? s.limitedNote : undefined}
              />
            </>
          )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, paddingHorizontal: 16 },
  button: { minHeight: 44, justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  action: { fontSize: 17 },
  title: { flexShrink: 1, fontSize: 17, fontWeight: '600' },
  search: { paddingHorizontal: 16, paddingBottom: 12 },
});
