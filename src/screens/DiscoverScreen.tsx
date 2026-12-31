import { Stack, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { Group, NavigationRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 日付や人の組み合わせから、節目や共通点を見つける画面の入口。 */
export function DiscoverScreen() {
  const router = useRouter();
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(20) }]}
      >
        <Group footer={s.discoverDayNote}><NavigationRow label={s.discoverDay} onPress={() => router.push('/birthdates/discover/day')} /></Group>
        <Group footer={s.pairNote}><NavigationRow label={s.pair} onPress={() => router.push('/birthdates/discover/pair')} /></Group>
        <Group footer={s.commonNote}><NavigationRow label={s.common} onPress={() => router.push('/birthdates/discover/common')} /></Group>
        <Group footer={s.overlapsNote}><NavigationRow label={s.overlaps} onPress={() => router.push('/birthdates/discover/overlaps')} /></Group>
      </ScrollView>
      <Stack.Screen options={{ title: s.discover }} />
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
