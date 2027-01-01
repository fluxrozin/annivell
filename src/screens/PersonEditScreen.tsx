import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { usePersonChanges } from '../contacts/usePersonChanges.ts';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { NAME_FIELDS, newPersonDraft, parsePersonDraft, personDraftOf, type PersonDraft } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { BirthRow } from '../ui/BirthRow.tsx';
import { dismissCount } from '../ui/dismissCount.ts';
import { personName } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { Group, InputRow, LinkRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useDiscardGuard } from '../ui/useDiscardGuard.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { YearlyRecords } from '../ui/YearlyRecords.tsx';

/** 欧文の並びでは、名を先に入力する。 */
const GIVEN_NAME_FIRST = ['givenName', 'familyName', 'phoneticGivenName', 'phoneticFamilyName', 'nickname'] as const;

/** 連絡先にない人の登録と編集。id があれば編集。 */
export function PersonEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { anniversaries } = useAnniversaries();
  const { s } = useSettings().i18n;
  // 編集中に一覧が変わっても、入力を保つ。
  const [initial] = useState((): PersonDraft | undefined => {
    if (id === undefined) return newPersonDraft;
    const person = anniversaries.status === 'ready' ? anniversaries.people.find((p) => p.id === id) : undefined;
    return person && personDraftOf(person);
  });
  if (!initial) return <Message title={s.personMissing} />;
  return <Editor id={id} initial={initial} />;
}

function Editor({ id, initial }: { id: string | undefined; initial: PersonDraft }) {
  const router = useRouter();
  const navigation = useNavigation();
  const { savePerson } = useAnniversaries();
  const { remove } = usePersonChanges();
  const { today } = useContacts();
  const { everyone } = usePeople();
  const { settings: { preferNickname }, i18n } = useSettings();
  const { s } = i18n;
  const names = i18n.japaneseCustoms ? NAME_FIELDS : GIVEN_NAME_FIRST;
  const theme = useTheme();
  const { space } = useTextScale();
  const [draft, setDraft] = useState(initial);
  const change = (part: Partial<PersonDraft>) => setDraft((current) => ({ ...current, ...part }));
  const leave = useDiscardGuard((Object.keys(initial) as (keyof PersonDraft)[]).some((key) => draft[key] !== initial[key]));

  const parsed = parsePersonDraft(draft);
  const onSave = () => {
    if ('errors' in parsed) {
      const reasons = { name: s.nameNeeded, birth: s.birthNeeded };
      Alert.alert(s.cannotSaveYet, parsed.errors.map((error) => reasons[error]).join('\n'));
      return;
    }
    if (savePerson(parsed.content, id)) leave(() => router.back());
    else Alert.alert(s.saveFailed);
  };
  const saved = everyone.find((p) => p.id === id);
  const onDelete = (target: string) => Alert.alert(s.deletePersonTitle(saved ? personName(saved, preferNickname, s) : s.noName), s.deletePersonBody, [
    { text: s.cancel, style: 'cancel' },
    {
      text: s.delete, style: 'destructive',
      onPress: () => {
        if (remove(target)) leave(() => router.dismiss(dismissCount(navigation.getState()?.routes ?? [], 'person', target)));
        else Alert.alert(s.deleteFailed);
      },
    },
  ]);

  return (
    <>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
        <Group footer={s.nameNote}>
          {names.map((field) => (
            <InputRow
              key={field} label={s[field]} name={s[field]} placeholder={s.notSet} value={draft[field]} autoCorrect={false}
              onChangeText={(text) => change({ [field]: text })} returnKeyType="done"
            />
          ))}
        </Group>
        <Group footer={s.personNote}>
          <BirthRow value={draft.birth} today={today} onChange={(birth) => change({ birth })} />
        </Group>
        {id !== undefined && <YearlyRecords inEditor owner={{ kind: 'person', id }} />}
        {id !== undefined && <Group><LinkRow destructive label={s.deletePerson} onPress={() => onDelete(id)} /></Group>}
      </ScrollView>
      <Stack.Screen options={{ title: id === undefined ? s.addPerson : s.editPerson }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={() => router.back()}>{s.cancel}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" onPress={onSave}>{s.save}</Stack.Toolbar.Button>
      </Stack.Toolbar>
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
