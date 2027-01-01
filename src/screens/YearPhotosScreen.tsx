import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useSelectedAnniversary } from '../anniversaries/useSelectedAnniversary.ts';
import type { Anniversary } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AnniversaryMissing } from '../ui/AnniversaryMissing.tsx';
import { useActionMenu } from '../ui/ActionMenu.tsx';
import { ComparisonCard } from '../ui/ComparisonCard.tsx';
import { FramedPhoto } from '../ui/FramedPhoto.tsx';
import { Message } from '../ui/Message.tsx';
import { Group, LinkRow, NavigationRow, Segments } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { useYearPhotos } from '../ui/useYearPhotos.ts';

type Mode = 'single' | 'side';

/** 年ごとの写真を、1枚ずつ、または2枚並べて見る。 */
export function YearPhotosScreen() {
  const event = useSelectedAnniversary();
  const { s } = useSettings().i18n;
  return (
    <>
      {event ? <YearPhotos event={event} /> : <AnniversaryMissing />}
      <Stack.Screen options={{ title: s.yearPhotos }} />
    </>
  );
}

function YearPhotos({ event }: { event: Anniversary }) {
  const router = useRouter();
  const paths = useTabPaths();
  const showMenu = useActionMenu();
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const window = useWindowDimensions();
  const photos = useYearPhotos(event);
  const [mode, setMode] = useState<Mode>('single');
  const [years, setYears] = useState<Readonly<{ first?: number; second?: number }>>({});

  const oldest = photos[0];
  const latest = photos.at(-1);
  if (!oldest || !latest) return <Message title={s.noYearPhotos} body={s.noYearPhotosBody} />;
  const first = photos.find((p) => p.year === years.first) ?? oldest;
  const second = photos.find((p) => p.year === years.second) ?? latest;
  const comparable = first !== second;
  const choose = (title: string, key: 'first' | 'second', other: number) => showMenu(title, photos
    .filter(({ year }) => year !== other)
    .map(({ year, label }) => ({ label, onSelect: () => setYears({ first: first.year, second: second.year, [key]: year }) })));

  // 全画面と同じ縦横比にし、「写真を調整」で合わせた位置で見せる。
  const height = window.height * 0.55;
  const width = height * (window.width / window.height);
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={[styles.content, { gap: space(20) }]}
    >
      {photos.length > 1 && (
        <View style={styles.inset}>
          <Segments options={[['single', s.oneByOne], ['side', s.sideBySide]]} value={mode} onChange={setMode} />
        </View>
      )}
      {(mode === 'single' || !comparable) && (
        <FlatList
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          data={photos}
          keyExtractor={({ year }) => String(year)}
          initialScrollIndex={photos.length - 1}
          getItemLayout={(_, index) => ({ length: window.width, offset: window.width * index, index })}
          renderItem={({ item: { uri, framing, label, record } }) => (
            <View accessible accessibilityRole="image" accessibilityLabel={[label, record.note].filter(Boolean).join(', ')} style={[styles.page, { width: window.width, gap: space(8) }]}>
              <FramedPhoto uri={uri} framing={framing} width={width} height={height} borderRadius={12} />
              <Text style={[styles.year, { color: theme.text }]}>{label}</Text>
              {record.note !== '' && <Text style={[styles.note, { color: theme.secondary }]}>{record.note}</Text>}
            </View>
          )}
        />
      )}
      {mode === 'side' && comparable && (
        <>
          <View accessible accessibilityRole="image" accessibilityLabel={`${first.label}, ${second.label}`} style={styles.inset}>
            <ComparisonCard photos={[first, second]} title="" width={window.width - 32} height={window.width - 32} />
          </View>
          <View style={styles.inset}>
            <Group>
              <NavigationRow label={s.firstPhoto} value={first.label} onPress={() => choose(s.firstPhoto, 'first', second.year)} />
              <NavigationRow label={s.secondPhoto} value={second.label} onPress={() => choose(s.secondPhoto, 'second', first.year)} />
              <LinkRow label={s.shareComparison} onPress={() => router.push({ pathname: paths.share, params: { id: event.id, compare: `${first.year},${second.year}` } })} />
            </Group>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 16 },
  inset: { paddingHorizontal: 16 },
  page: { alignItems: 'center', gap: 8 },
  year: { fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'center' },
  note: { fontSize: 15, textAlign: 'center', paddingHorizontal: 16 },
});
