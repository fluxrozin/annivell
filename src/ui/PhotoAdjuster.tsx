import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Alert, Image, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  applyGesture, gestureBetween, initialFraming, snapRotation, turnRight, type PhotoFraming, type Point,
} from '../domain/photo/framing.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { FramedPhoto } from './FramedPhoto.tsx';
import { CAPTION_BOTTOM, PhotoCaption, type Caption } from './PhotoCaption.tsx';

type Props = Readonly<{
  uri: string;
  /** これまでの調整。null なら初めて調整する */
  framing: PhotoFraming | null;
  caption: Caption | undefined;
  onCancel: () => void;
  onDone: (framing: PhotoFraming) => void;
}>;

/** 写真の画面と同じ見え方のまま、指で写真を動かす。1本で移動、2本で拡大と回転。 */
export function PhotoAdjuster(props: Props) {
  return (
    <Modal animationType="slide" presentationStyle="fullScreen" onRequestClose={props.onCancel}>
      <SafeAreaProvider><Adjuster {...props} /></SafeAreaProvider>
    </Modal>
  );
}

function Adjuster({ uri, framing: saved, caption, onCancel, onDone }: Props) {
  const { s } = useSettings().i18n;
  const { width, height } = useWindowDimensions();
  const frame = { width, height };
  const { top, bottom } = useSafeAreaInsets();
  const [framing, setFraming] = useState(saved);
  const fingers = useRef<readonly Point[]>([]);

  useEffect(() => {
    if (saved) return undefined;
    let active = true;
    Image.getSize(
      uri,
      (imageWidth, imageHeight) => { if (active) setFraming(initialFraming(imageWidth / imageHeight)); },
      () => { if (active) { Alert.alert(s.photoFailed); onCancel(); } },
    );
    return () => { active = false; };
    // 開いたときに1度だけ調べる
  }, []);

  const change = (update: (current: PhotoFraming) => PhotoFraming) => setFraming((current) => current && update(current));
  const positions = ({ nativeEvent: { touches } }: GestureResponderEvent): readonly Point[] =>
    [...touches].sort((a, b) => Number(a.identifier) - Number(b.identifier)).slice(0, 2)
      .map(({ pageX, pageY }) => ({ x: pageX - width / 2, y: pageY - height / 2 }));
  const onMove = (event: GestureResponderEvent) => {
    const now = positions(event);
    const gesture = gestureBetween(fingers.current, now);
    fingers.current = now;
    if (gesture) change((current) => applyGesture(current, frame, gesture));
  };
  const onRelease = () => {
    fingers.current = [];
    change((current) => snapRotation(current, frame));
  };

  return (
    <View style={styles.screen}>
      <View
        accessible
        accessibilityLabel={s.photo}
        accessibilityHint={s.adjustHint}
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(event) => { fingers.current = positions(event); }}
        // 指の数が変わったら、その位置から数え直す。
        onResponderStart={(event) => { fingers.current = positions(event); }}
        onResponderEnd={(event) => { fingers.current = positions(event); }}
        onResponderMove={onMove}
        onResponderRelease={onRelease}
        onResponderTerminate={onRelease}
      >
        {framing && <FramedPhoto uri={uri} framing={framing} width={width} height={height} />}
      </View>
      <View pointerEvents="none" style={[styles.shade, { height: top + 90 }]} />
      {caption && <View pointerEvents="none" style={styles.caption}><PhotoCaption {...caption} bottom={CAPTION_BOTTOM} /></View>}
      <View pointerEvents="box-none" style={[styles.bar, { top: top + 8 }]}>
        <BarButton label={s.cancel} onPress={onCancel} />
        <BarButton bold label={s.done} disabled={!framing} onPress={() => framing && onDone(framing)} />
      </View>
      <View pointerEvents="box-none" style={[styles.bar, { bottom: Math.max(bottom, 12) }]}>
        <BarButton label={s.rotateRight} onPress={() => change((current) => turnRight(current, frame))} />
        <BarButton label={s.resetPhoto} onPress={() => change(({ aspect }) => initialFraming(aspect))} />
      </View>
      <StatusBar style="light" />
    </View>
  );
}

function BarButton({ label, bold = false, disabled = false, onPress }: { label: string; bold?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.dimmed]}
    >
      <Text maxFontSizeMultiplier={1.5} style={[styles.label, bold && styles.bold]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  shade: {
    position: 'absolute', top: 0, left: 0, right: 0,
    backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0))',
  },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  dimmed: { opacity: 0.5 },
  label: { color: '#ffffff', fontSize: 16 },
  bold: { fontWeight: '700' },
});
