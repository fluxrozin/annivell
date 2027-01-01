import { Stack, useRouter } from 'expo-router';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { PageScroll } from '../ui/PageScroll.tsx';
import { Group, NavigationRow } from '../ui/Rows.tsx';

/** 日付や人の組み合わせから、年齢や節目を見つける画面の入口。 */
export function DiscoverScreen() {
  const router = useRouter();
  const { s } = useSettings().i18n;
  return (
    <>
      <PageScroll gap={20}>
        <Group footer={s.discoverDayNote}><NavigationRow label={s.discoverDay} onPress={() => router.push('/birthdates/discover/day')} /></Group>
        <Group><NavigationRow label={s.pair} onPress={() => router.push('/birthdates/discover/pair')} /></Group>
      </PageScroll>
      <Stack.Screen options={{ title: s.discover }} />
    </>
  );
}
