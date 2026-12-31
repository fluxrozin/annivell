import { Stack } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { personName } from '../ui/format.ts';
import { PairRows } from '../ui/PairRows.tsx';
import { PersonPicker } from '../ui/PersonPicker.tsx';
import { Group, NavigationRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 選んだ2人の、年の差と節目。1人目は、自分を選んでいればその人から始める。 */
export function PairScreen() {
  const { everyone } = usePeople();
  const { selfId } = useMarkedPeople();
  const { settings: { preferNickname }, i18n: { s } } = useSettings();
  const theme = useTheme();
  const { space } = useTextScale();
  const [ids, setIds] = useState<readonly [string, string]>([selfId, '']);
  const [choosing, setChoosing] = useState<0 | 1>();
  const [first, second] = ids.map((id) => everyone.find((p) => p.id === id));
  const nameOf = (person: typeof first) => (person ? personName(person, preferNickname, s) : s.notSet);
  const missingBirth = (first && !first.birth) || (second && !second.birth);
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(24) }]}
      >
        <Group footer={missingBirth ? s.pairNeedsBirthday : undefined}>
          <NavigationRow label={s.firstPerson} value={nameOf(first)} onPress={() => setChoosing(0)} />
          <NavigationRow label={s.secondPerson} value={nameOf(second)} onPress={() => setChoosing(1)} />
        </Group>
        {first?.birth && second?.birth && (
          <Group footer={s.pairNote}>
            <PairRows first={{ name: nameOf(first), birth: first.birth }} second={{ name: nameOf(second), birth: second.birth }} />
          </Group>
        )}
      </ScrollView>
      {choosing !== undefined && (
        <PersonPicker
          birthdayOnly
          exclude={ids}
          onCancel={() => setChoosing(undefined)}
          onPick={({ id }) => {
            setIds(choosing === 0 ? [id, ids[1]] : [ids[0], id]);
            setChoosing(undefined);
          }}
        />
      )}
      <Stack.Screen options={{ title: s.pair }} />
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
