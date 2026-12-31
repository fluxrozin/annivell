import { Stack, useNavigation, useRouter } from 'expo-router';
import { useRef, useState, type ReactNode, type Ref } from 'react';
import { Alert, ScrollView, StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { Segments } from './Rows.tsx';
import { shareFile } from './shareFile.ts';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

export type ImageShape = 'square' | 'screen';
/** 書き出す画像に渡すもの。中の写真をすべて読み終えたら onReady を呼ぶ */
export type ImageProps = Readonly<{ width: number; height: number; ref?: Ref<ViewInstance>; onReady?: () => void; onError?: () => void }>;

/** 画像を確かめ、載せる内容を選んでから共有する画面。children は、画像の下に置く設定。 */
export function ImageShare({ initialShape, renderImage, children }: Readonly<{
  initialShape: ImageShape;
  renderImage: (props: ImageProps) => ReactNode;
  children?: ReactNode;
}>) {
  const router = useRouter();
  const navigation = useNavigation();
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const window = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const [shape, setShape] = useState(initialShape);
  const [exporting, setExporting] = useState(false);
  const card = useRef<ViewInstance>(null);

  const { width } = window;
  const height = shape === 'screen' ? window.height : width;
  const previewHeight = window.height * 0.42;
  const fit = Math.min((width - 32) / width, previewHeight / height, 1);

  const onFailed = () => {
    setExporting(false);
    Alert.alert(s.shareFailed);
  };
  const onReady = async () => {
    try {
      const path = await captureRef(card, { format: 'jpg', quality: 0.9 });
      setExporting(false);
      const shared = await shareFile(path);
      releaseCapture(path);
      // 共有先のアプリから通知などで別の画面へ移っていたら、その画面を閉じてしまわないようにする。
      if (shared && navigation.isFocused()) router.back();
    } catch {
      onFailed();
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {/* 書き出す間だけ、縮めていない画像を画面の後ろに置く。 */}
      {exporting && (
        <View accessibilityElementsHidden pointerEvents="none" style={styles.behind}>
          {renderImage({ width, height, ref: card, onReady: () => void onReady(), onError: onFailed })}
        </View>
      )}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(24), paddingBottom: bottom + 16 }]}
      >
        <View style={[styles.preview, { height: previewHeight }]}>
          <View accessible accessibilityRole="image" accessibilityLabel={s.sharePreview} style={{ width: width * fit, height: height * fit }}>
            <View style={{ width, height, transformOrigin: 'top left', transform: [{ scale: fit }] }}>{renderImage({ width, height })}</View>
          </View>
        </View>
        <Segments options={[['square', s.squareShape], ['screen', s.screenShape]]} value={shape} onChange={setShape} />
        {children}
      </ScrollView>
      <Stack.Screen options={{ title: s.sharePreview }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button onPress={() => router.back()}>{s.close}</Stack.Toolbar.Button>
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button variant="done" disabled={exporting} onPress={() => setExporting(true)}>{s.share}</Stack.Toolbar.Button>
      </Stack.Toolbar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  behind: { position: 'absolute', top: 0, left: 0 },
  content: { padding: 16 },
  preview: { alignItems: 'center', justifyContent: 'center' },
});
