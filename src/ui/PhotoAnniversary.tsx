import { Stack, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, useColorScheme, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Anniversary } from '../domain/anniversaries/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AnniversaryBackdrop, hasPhoto } from './AnniversaryBackdrop.tsx';
import { CAPTION_BOTTOM, PhotoCaption, type Caption } from './PhotoCaption.tsx';

// iOS 26 以降は戻るボタンと同じく、ガラスに載せる記号の色を iOS に任せる。
const glass = Platform.OS === 'ios' && parseInt(Platform.Version, 10) >= 26;
const headerColors = glass ? {} : { headerTintColor: '#ffffff' };
const buttonColors = glass ? {} : { tintColor: '#ffffff' };

type Props = Readonly<{
  event: Anniversary;
  caption: Caption;
  onShare: (shape: 'square' | 'screen') => void;
  onDetails: () => void;
  onEdit: () => void;
}>;

/** 写真（なければ記念日ごとの色）を全画面に敷き、日数・期間・題名を重ねる。共有、詳細、編集は右上のボタンから。 */
export function PhotoAnniversary({ event, caption, onShare, onDetails, onEdit }: Props) {
  const { s } = useSettings().i18n;
  const focused = useIsFocused();
  const dark = useColorScheme() === 'dark';
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom + 24, CAPTION_BOTTOM);
  // ダークと旧 iOS では白いボタンの下端まで影を保つ。ライトのガラスでは時刻の下から薄くする。
  const shadeHeight = insets.top + (glass && !dark ? 0 : 52) + 88;

  return (
    <View style={styles.screen}>
      <View style={StyleSheet.absoluteFill}><AnniversaryBackdrop event={event} width={width} height={height} /></View>
      <View pointerEvents="none" style={[styles.topShade, { height: shadeHeight }]} />
      <PhotoCaption {...caption} onPhoto={hasPhoto(event)} bottom={bottom} />
      {/* 日付の下からタブの背後だけを調整する。共有用の PhotoCaption には含めない。 */}
      {glass && <View pointerEvents="none" style={[styles.tabShade, dark ? styles.darkTabs : styles.lightTabs, { height: bottom }]} />}
      {/* 詳細や別のタブへ移っても画面は残るため、見えている間だけ時刻などを白くする。 */}
      {focused && <StatusBar style="light" />}
      <Stack.Screen options={{ title: '', headerTransparent: true, ...headerColors }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="square.and.arrow.up" title={s.exportImage} accessibilityLabel={s.share} {...buttonColors}>
          {/* 見出しがボタンの文字にも使われないよう、ボタンの文字は空にする。 */}
          <Stack.Toolbar.Label>{''}</Stack.Toolbar.Label>
          <Stack.Toolbar.MenuAction icon="square" onPress={() => onShare('square')}>{s.squareImage}</Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="iphone" onPress={() => onShare('screen')}>{s.screenImage}</Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Button icon="info.circle" accessibilityLabel={s.details} {...buttonColors} onPress={onDetails} />
        <Stack.Toolbar.Button icon="pencil" accessibilityLabel={s.edit} {...buttonColors} onPress={onEdit} />
      </Stack.Toolbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#000000' },
  topShade: {
    position: 'absolute', top: 0, left: 0, right: 0,
    backgroundImage: 'linear-gradient(to top, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.08) 26px, rgba(0, 0, 0, 0.56) 88px)',
  },
  tabShade: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  // アイコンとタブ名の後ろを中心に明るくし、画面の下端で再び写真を透かす。
  lightTabs: {
    backgroundImage: 'linear-gradient(to bottom, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0.08) 14%, rgba(255, 255, 255, 0.54) 50%, rgba(255, 255, 255, 0.50) 70%, rgba(255, 255, 255, 0.10))',
  },
  darkTabs: { backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.68) 48%)' },
});
