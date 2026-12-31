import { Stack, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople, useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { compareByName } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Avatar } from '../ui/Avatar.tsx';
import { ContactsMessage } from '../ui/ContactsMessage.tsx';
import { personName } from '../ui/format.ts';
import { ListRow } from '../ui/ListRow.tsx';
import { SectionedList } from '../ui/SectionedList.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 非表示の人を確かめる。✕ を押すと一覧に戻し、名前を押すと人物の画面を開く。 */
export function HiddenPeopleScreen() {
  const router = useRouter();
  const paths = useTabPaths();
  const { contacts } = useContacts();
  const { settings, i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { avatar } = useTextScale();
  const { setPersonHidden } = useMarkedPeople();
  const { hidden } = useListedPeople();
  const sorted = useMemo(() => [...hidden].sort(compareByName), [hidden]);

  return (
    <>
      {contacts.status !== 'ready' && hidden.length === 0
        ? <ContactsMessage status={contacts.status} permissionTitle={s.permissionTitle} deniedBody={s.deniedBody} />
        : (
          <SectionedList
            sections={sorted.length === 0 ? [] : [{ key: 'hidden', title: '', data: sorted }]}
            keyOf={(person) => person.id}
            renderItem={(person) => (
              <View style={[styles.row, { backgroundColor: theme.card }]}>
                <View style={styles.person}>
                  <ListRow
                    leading={settings.showContactPhotos && <Avatar person={person} size={avatar(44)} showPhoto />}
                    title={personName(person, settings.preferNickname, s)}
                    detail={i18n.monthDay(person.birth)}
                    onPress={() => router.push({ pathname: paths.person, params: { id: person.id } })}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={s.unhidePerson(personName(person, settings.preferNickname, s))}
                  onPress={() => setPersonHidden(person.id, false)}
                  style={({ pressed }) => [styles.remove, pressed && { backgroundColor: theme.separator }]}
                >
                  <Text maxFontSizeMultiplier={1.5} style={[styles.cross, { color: theme.secondary }]}>✕</Text>
                </Pressable>
              </View>
            )}
            empty={{ title: s.nobodyHiddenTitle, body: s.nobodyHiddenBody }}
            header={sorted.length > 0
              ? <Text style={[styles.note, { color: theme.secondary }]}>{s.hiddenPeopleNote}</Text>
              : undefined}
          />
        )}
      <Stack.Screen options={{ title: s.hiddenPeople }} />
    </>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 14, lineHeight: 20, paddingHorizontal: 16, paddingVertical: 12 },
  row: { flexDirection: 'row' },
  person: { flex: 1 },
  remove: { width: 56, alignItems: 'center', justifyContent: 'center' },
  cross: { fontSize: 18 },
});
