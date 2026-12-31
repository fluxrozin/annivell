import { Stack, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useMissingPeople } from '../contacts/useMissingPeople.ts';
import { anniversariesOf, recordsOf } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { joinNames } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { Group, NavigationRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';

/** 連絡先から消えたなどで見つからない人。名前は保存していないので、記念日や記録を手がかりに選び直す。 */
export function MissingPeopleScreen() {
  const router = useRouter();
  const { person: pathname } = useTabPaths();
  const { anniversaries } = useAnniversaries();
  const missing = useMissingPeople();
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const clueOf = (id: string): string => {
    if (anniversaries.status !== 'ready') return '';
    const titles = anniversariesOf(anniversaries.events, id).map((e) => e.title);
    const notes = recordsOf(anniversaries.records, { kind: 'person', id }).map(({ year, note }) => `${s.recordTitle(year)} ${note}`);
    return joinNames([...titles, ...notes].slice(0, 3)) || s.self;
  };
  return (
    <>
      {missing.length === 0 ? <Message title={s.nobodyMissing} /> : (
        <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: theme.background }} contentContainerStyle={styles.content}>
          <Group footer={s.missingPeopleNote}>
            {missing.map((id) => <NavigationRow key={id} label={clueOf(id)} onPress={() => router.push({ pathname, params: { id } })} />)}
          </Group>
        </ScrollView>
      )}
      <Stack.Screen options={{ title: s.missingPeople }} />
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
