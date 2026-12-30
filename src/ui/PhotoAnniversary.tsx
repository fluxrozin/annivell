import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Alert, Image, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { PhotoCaption, type Caption } from './PhotoCaption.tsx';

/** タブバーと、その下の余白の高さ。safe area にタブバーが含まれない場合に備える。 */
const TAB_BAR_HEIGHT = 83;
const WHITE = '#ffffff';

type Props = Readonly<{
  photo: string;
  caption: Caption;
  onShare: (shape: 'square' | 'screen') => void;
  onChangePhoto: () => void;
  onRemovePhoto: () => void;
  onDetails: () => void;
}>;

/** 写真を全画面に敷き、日数・期間・題名を重ねる。共有、写真の変更、詳細は右上のボタンから。 */
export function PhotoAnniversary({ photo, caption, onShare, onChangePhoto, onRemovePhoto, onDetails }: Props) {
  const { s } = useSettings().i18n;
  const { height } = useWindowDimensions();
  const bottom = Math.max(useSafeAreaInsets().bottom, TAB_BAR_HEIGHT) + 24;
  const confirmRemove = () => Alert.alert(s.removePhotoTitle, s.removePhotoBody, [
    { text: s.cancel, style: 'cancel' },
    { text: s.removePhoto, style: 'destructive', onPress: onRemovePhoto },
  ]);

  return (
    <View style={styles.screen}>
      <Image accessible={false} source={{ uri: photo }} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={styles.topShade} />
      {/* 大きい文字で収まらないときだけスクロールする。 */}
      <ScrollView
        alwaysBounceVertical={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[styles.content, { minHeight: height }]}
      >
        <PhotoCaption {...caption} bottom={bottom} />
      </ScrollView>
      <StatusBar style="light" />
      <Stack.Screen options={{ title: '', headerTransparent: true, headerTintColor: WHITE }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="square.and.arrow.up" accessibilityLabel={s.share} tintColor={WHITE}>
          <Stack.Toolbar.MenuAction icon="square" onPress={() => onShare('square')}>{s.squareImage}</Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="iphone" onPress={() => onShare('screen')}>{s.screenImage}</Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Menu icon="photo" accessibilityLabel={s.photo} tintColor={WHITE}>
          <Stack.Toolbar.MenuAction icon="photo.on.rectangle" onPress={onChangePhoto}>{s.changePhoto}</Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="trash" destructive onPress={confirmRemove}>{s.removePhoto}</Stack.Toolbar.MenuAction>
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
  content: { justifyContent: 'flex-end' },
});
