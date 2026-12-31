import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useSelectedAnniversary } from '../anniversaries/useSelectedAnniversary.ts';
import type { Anniversary } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useActionMenu } from '../ui/ActionMenu.tsx';
import { ComparisonCard, type YearPhoto } from '../ui/ComparisonCard.tsx';
import { FramedPhoto } from '../ui/FramedPhoto.tsx';
import { Message } from '../ui/Message.tsx';
import { PhotoAdjuster } from '../ui/PhotoAdjuster.tsx';
import { Group, LinkRow, NavigationRow, Segments } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { useYearPhotos } from '../ui/useYearPhotos.ts';

type Mode = 'single' | 'side' | 'overlay';

/** 年ごとの写真を、1枚ずつ、2枚並べて、または重ねて見る。 */
export function YearPhotosScreen() {
  const event = useSelectedAnniversary();
  const { s } = useSettings().i18n;
  return (
    <>
      {event ? <YearPhotos event={event} /> : <Message title={s.anniversaryMissing} body={s.anniversaryMissingBody} />}
      <Stack.Screen options={{ title: s.yearPhotos }} />
    </>
  );
}

function YearPhotos({ event }: { event: Anniversary }) {
  const router = useRouter();
  const paths = useTabPaths();
  const showMenu = useActionMenu();
  const { s } = useSettings().i18n;
  const { saveRecord } = useAnniversaries();
  const theme = useTheme();
  const { space } = useTextScale();
  const window = useWindowDimensions();
  const photos = useYearPhotos(event);
  const [mode, setMode] = useState<Mode>('single');
  const [years, setYears] = useState<Readonly<{ first?: number; second?: number }>>({});
  const [aligning, setAligning] = useState(false);

  const oldest = photos[0];
  const latest = photos.at(-1);
  if (!oldest || !latest) return <Message title={s.noYearPhotos} body={s.noYearPhotosBody} />;
  const first = photos.find((p) => p.year === years.first) ?? oldest;
  const second = photos.find((p) => p.year === years.second) ?? latest;
  const comparable = first !== second;
  const choose = (title: string, key: 'first' | 'second', other: number) => showMenu(title, photos
    .filter(({ year }) => year !== other)
    .map(({ year, label }) => ({ label, onSelect: () => setYears({ first: first.year, second: second.year, [key]: year }) })));

  // 全画面と同じ縦横比にし、「写真を調整」で合わせた位置がそのまま重なるようにする。
  const height = window.height * 0.55;
  const width = height * (window.width / window.height);
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(20) }]}
      >
        {photos.length > 1 && (
          <View style={styles.inset}>
            <Segments options={[['single', s.oneByOne], ['side', s.sideBySide], ['overlay', s.overlaid]]} value={mode} onChange={setMode} />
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
        {mode !== 'single' && comparable && (
          <>
            {mode === 'side'
              ? (
                <View accessible accessibilityRole="image" accessibilityLabel={`${first.label}, ${second.label}`} style={styles.inset}>
                  <ComparisonCard photos={[first, second]} title="" width={window.width - 32} height={window.width - 32} />
                </View>
              )
              : <Overlay key={`${first.year}-${second.year}`} first={first} second={second} width={width} height={height} />}
            <View style={[styles.inset, { gap: space(20) }]}>
              <Group footer={mode === 'overlay' ? s.overlayNote : undefined}>
                <NavigationRow label={s.firstPhoto} value={first.label} onPress={() => choose(s.firstPhoto, 'first', second.year)} />
                <NavigationRow label={s.secondPhoto} value={second.label} onPress={() => choose(s.secondPhoto, 'second', first.year)} />
                {mode === 'overlay'
                  ? <LinkRow label={s.alignPhotos} onPress={() => setAligning(true)} />
                  : <LinkRow label={s.shareComparison} onPress={() => router.push({ pathname: paths.share, params: { id: event.id, compare: `${first.year},${second.year}` } })} />}
              </Group>
            </View>
          </>
        )}
      </ScrollView>
      {aligning && (
        <PhotoAdjuster
          uri={second.uri} framing={second.framing} caption={undefined} guide={first}
          onCancel={() => setAligning(false)}
          onDone={(photoFraming) => {
            if (!saveRecord({ ...second.record, photoFraming }, second.year)) Alert.alert(s.saveFailed);
            setAligning(false);
          }}
        />
      )}
    </>
  );
}

/** 2枚を重ね、左右に払うと入れ替わっていく。 */
function Overlay({ first, second, width, height }: { first: YearPhoto; second: YearPhoto; width: number; height: number }) {
  const { s } = useSettings().i18n;
  const theme = useTheme();
  /** 上に重ねた写真の濃さ */
  const mix = useSharedValue(0.5);
  const pan = usePanGesture({
    // 縦に動かしたときは、画面のスクロールに譲る。
    activeOffsetX: [-6, 6],
    failOffsetY: [-12, 12],
    onUpdate: ({ changeX }) => {
      'worklet';
      mix.set(Math.min(1, Math.max(0, mix.get() + changeX / width)));
    },
  });
  const above = useAnimatedStyle(() => ({ opacity: mix.get() }));
  const step = (by: number) => mix.set(Math.min(1, Math.max(0, mix.get() + by)));
  return (
    <View style={styles.page}>
      <GestureDetector gesture={pan}>
        <View
          collapsable={false}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`${first.label}, ${second.label}`}
          accessibilityHint={s.overlayNote}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 0.25 : -0.25)}
          style={{ width, height }}
        >
          <FramedPhoto uri={first.uri} framing={first.framing} width={width} height={height} borderRadius={12} />
          <Animated.View style={[StyleSheet.absoluteFill, above]}>
            <FramedPhoto uri={second.uri} framing={second.framing} width={width} height={height} borderRadius={12} />
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={[styles.ends, { width }]}>
        <Text style={[styles.note, { color: theme.secondary }]}>← {first.year}</Text>
        <Text style={[styles.note, { color: theme.secondary }]}>{second.year} →</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 16 },
  inset: { paddingHorizontal: 16 },
  page: { alignItems: 'center', gap: 8 },
  year: { fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'center' },
  note: { fontSize: 15, textAlign: 'center', paddingHorizontal: 16 },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
