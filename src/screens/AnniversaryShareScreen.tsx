import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, Share, StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef, releaseCapture } from 'react-native-view-shot';

import { useSelectedAnniversary } from '../anniversaries/useSelectedAnniversary.ts';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { captionOf } from '../ui/anniversaryText.ts';
import { MemorialCard } from '../ui/MemorialCard.tsx';
import { Message } from '../ui/Message.tsx';
import { useTheme } from '../ui/theme.ts';

/** 記念画像を確かめてから共有する。経路の shape が screen なら画面と同じ形、それ以外は正方形。 */
export function AnniversaryShareScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { shape } = useLocalSearchParams<{ shape?: string }>();
  const event = useSelectedAnniversary();
  const { today } = useContacts();
  const { settings: { leapDayPolicy }, i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const window = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [exporting, setExporting] = useState(false);
  const card = useRef<ViewInstance>(null);

  if (!event) return <Message title={s.anniversaryMissing} body={s.anniversaryMissingBody} />;

  const width = window.width;
  const height = shape === 'screen' ? window.height : width;
  const image = { event, caption: captionOf(event, today, leapDayPolicy, i18n), width, height };
  const fit = Math.min(area.width / width, area.height / height, 1);

  const onFailed = () => {
    setExporting(false);
    Alert.alert(s.shareFailed);
  };
  const onReady = async () => {
    try {
      const path = await captureRef(card, { format: 'jpg', quality: 0.9 });
      setExporting(false);
      // 共有先のアプリから通知などで別の画面へ移っていたら、その画面を閉じてしまわないようにする。
      void shareImage(path).then((shared) => { if (shared && navigation.isFocused()) router.back(); });
    } catch {
      onFailed();
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      {/* 書き出す間だけ、縮めていない画像をプレビューの後ろに置く。 */}
      {exporting && (
        <View accessibilityElementsHidden pointerEvents="none" style={styles.behind}>
          <MemorialCard {...image} ref={card} onReady={() => void onReady()} onError={onFailed} />
        </View>
      )}
      <View style={[styles.content, { paddingBottom: bottom + 16, backgroundColor: theme.background }]}>
        <View style={styles.preview} onLayout={({ nativeEvent }) => setArea(nativeEvent.layout)}>
          {area.width > 0 && (
            <View accessible accessibilityRole="image" accessibilityLabel={s.sharePreview} style={{ width: width * fit, height: height * fit }}>
              <View style={{ width, height, transformOrigin: 'top left', transform: [{ scale: fit }] }}>
                <MemorialCard {...image} />
              </View>
            </View>
          )}
        </View>
      </View>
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

/** 共有や保存を終えたら true。共有シートを閉じただけ、または失敗なら false。 */
async function shareImage(path: string): Promise<boolean> {
  let shared = false;
  try {
    // 共有先を選んだ後に取り消すと、完了が返らない。その場合の一時ファイルは、アプリの終了後に消える。
    const { action } = await Share.share({ url: path.startsWith('file://') ? path : `file://${path}` });
    shared = action === Share.sharedAction;
  } catch {
    // 共有先での失敗は、iOS が知らせる
  }
  releaseCapture(path);
  return shared;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  behind: { position: 'absolute', top: 0, left: 0 },
  content: { flex: 1, padding: 16 },
  preview: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
