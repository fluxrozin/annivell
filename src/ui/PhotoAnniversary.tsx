import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Anniversary } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AnniversaryBackdrop, hasPhoto } from './AnniversaryBackdrop.tsx';
import { CAPTION_BOTTOM, PhotoCaption, type Caption } from './PhotoCaption.tsx';

const WHITE = '#ffffff';

type Props = Readonly<{
  event: Anniversary;
  caption: Caption;
  onShare: (shape: 'square' | 'screen') => void;
  onDetails: () => void;
}>;

/** 写真（なければ記念日ごとの色）を全画面に敷き、日数・期間・題名を重ねる。共有と詳細は右上のボタンから。 */
export function PhotoAnniversary({ event, caption, onShare, onDetails }: Props) {
  const { s } = useSettings().i18n;
  const { width, height } = useWindowDimensions();
  const bottom = Math.max(useSafeAreaInsets().bottom + 24, CAPTION_BOTTOM);

  return (
    <View style={styles.screen}>
      <View style={StyleSheet.absoluteFill}><AnniversaryBackdrop event={event} width={width} height={height} /></View>
      <View pointerEvents="none" style={[styles.topShade, !hasPhoto(event) && styles.lightShade]} />
      {/* 大きい文字で収まらないときだけスクロールする。 */}
      <ScrollView
        alwaysBounceVertical={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[styles.content, { minHeight: height }]}
      >
        <PhotoCaption {...caption} shaded={hasPhoto(event)} bottom={bottom} />
      </ScrollView>
      <StatusBar style="light" />
      <Stack.Screen options={{ title: '', headerTransparent: true, headerTintColor: WHITE }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="square.and.arrow.up" title={s.exportImage} accessibilityLabel={s.share} tintColor={WHITE}>
          {/* 見出しがボタンの文字にも使われないよう、ボタンの文字は空にする。 */}
          <Stack.Toolbar.Label>{''}</Stack.Toolbar.Label>
          <Stack.Toolbar.MenuAction icon="square" onPress={() => onShare('square')}>{s.squareImage}</Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="iphone" onPress={() => onShare('screen')}>{s.screenImage}</Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Button icon="info.circle" accessibilityLabel={s.details} tintColor={WHITE} onPress={onDetails} />
      </Stack.Toolbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  // 明るい写真でも、上のボタンを読めるようにする。
  topShade: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 140,
    backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0))',
  },
  lightShade: { opacity: 0.4 },
  content: { justifyContent: 'flex-end' },
});
