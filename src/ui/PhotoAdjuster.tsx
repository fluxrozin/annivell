import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, Image, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  applyGesture, initialFraming, placePhoto, splitRotation, withRotation, type PhotoFraming,
} from '../domain/photo/framing.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { AngleDial } from './AngleDial.tsx';
import { FramedPhoto } from './FramedPhoto.tsx';
import { CAPTION_BOTTOM, PhotoCaption, type Caption } from './PhotoCaption.tsx';

const ROTATE_RIGHT = require('../../assets/rotate-right.png') as number;

type Props = Readonly<{
  uri: string;
  /** これまでの調整。null なら初めて調整する */
  framing: PhotoFraming | null;
  caption: Caption | undefined;
  /** 位置を合わせる相手の写真。上に薄く重ねる */
  guide?: Readonly<{ uri: string; framing: PhotoFraming | null }>;
  onCancel: () => void;
  onDone: (framing: PhotoFraming) => void;
}>;

/** 写真の画面と同じ見え方のまま、写真を動かす。1本の指で移動、2本で拡大、下の目盛りで傾き。 */
export function PhotoAdjuster(props: Props) {
  return (
    <Modal animationType="slide" presentationStyle="fullScreen" onRequestClose={props.onCancel}>
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaProvider><Adjuster {...props} /></SafeAreaProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** 指の動きに遅れないよう、調整中の値は React の状態にせず、画面側のスレッドで写真だけを動かす。 */
function Adjuster({ uri, framing: saved, caption, guide, onCancel, onDone }: Props) {
  const { s } = useSettings().i18n;
  const { width, height } = useWindowDimensions();
  const frame = { width, height };
  const { top, bottom } = useSafeAreaInsets();
  /** 写真の縦横比。わかるまでは操作できない */
  const [aspect, setAspect] = useState(saved?.aspect);
  const ready = aspect !== undefined;

  const [initial] = useState(() => saved ?? initialFraming(1));
  const framing = useSharedValue(initial);
  // 傾きは framing.rotation からも求められるが、±45度で90度の側へ移らないよう分けて持つ。
  const opened = splitRotation(initial.rotation);
  const quarter = useSharedValue(opened.quarter);
  const tilt = useSharedValue(opened.tilt);
  /** 傾け始めたときの調整。ここから計算し、傾きを戻せば位置も戻るようにする。 */
  const beforeTilt = useSharedValue(initial);

  useEffect(() => {
    if (saved) return undefined;
    let active = true;
    Image.getSize(
      uri,
      (imageWidth, imageHeight) => {
        if (!active) return;
        framing.set(initialFraming(imageWidth / imageHeight));
        setAspect(imageWidth / imageHeight);
      },
      () => { if (active) { Alert.alert(s.photoFailed); onCancel(); } },
    );
    return () => { active = false; };
    // 開いたときに1度だけ調べる
  }, []);

  const pan = usePanGesture({
    enabled: ready,
    minDistance: 1,
    onUpdate: ({ changeX, changeY }) => {
      'worklet';
      framing.set(applyGesture(framing.get(), frame, { from: { x: 0, y: 0 }, to: { x: changeX, y: changeY }, scale: 1 }));
    },
  });
  // 2本の指の中間の移動は pan が受け持つので、ここでは中間を軸に拡大だけをする。
  const pinch = usePinchGesture({
    enabled: ready,
    onUpdate: ({ focalX, focalY, scaleChange }) => {
      'worklet';
      const center = { x: focalX - width / 2, y: focalY - height / 2 };
      framing.set(applyGesture(framing.get(), frame, { from: center, to: center, scale: scaleChange }));
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch);

  const startTilting = () => {
    'worklet';
    beforeTilt.set(framing.get());
  };
  const changeTilt = (degrees: number) => {
    'worklet';
    tilt.set(degrees);
    framing.set(withRotation(beforeTilt.get(), frame, quarter.get() + degrees));
  };
  const turnRight = () => {
    const next = quarter.get() + 90;
    quarter.set(next);
    framing.set(withRotation(framing.get(), frame, next + tilt.get()));
  };
  const reset = () => {
    quarter.set(0);
    tilt.set(0);
    framing.set(initialFraming(framing.get().aspect));
  };

  // 大きさは変えずに変形だけで見せ、動かすたびに配置を計算し直さないようにする。
  const base = placePhoto(initialFraming(aspect ?? 1), frame);
  const moved = useAnimatedStyle(() => {
    const placed = placePhoto(framing.get(), frame);
    return {
      transform: [
        { translateX: placed.translateX }, { translateY: placed.translateY },
        { rotate: `${placed.rotation}deg` }, { scale: placed.width / base.width },
      ],
    };
  });

  return (
    <View style={styles.screen}>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          accessible
          accessibilityLabel={s.photo}
          accessibilityHint={s.adjustHint}
          style={[StyleSheet.absoluteFill, styles.frame]}
        >
          {ready && (
            <Animated.Image
              accessible={false}
              source={{ uri }}
              resizeMode="stretch"
              style={[
                {
                  position: 'absolute', width: base.width, height: base.height,
                  left: (width - base.width) / 2, top: (height - base.height) / 2,
                },
                moved,
              ]}
            />
          )}
        </View>
      </GestureDetector>
      {guide && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.guide]}><FramedPhoto {...guide} width={width} height={height} /></View>}
      <View pointerEvents="none" style={[styles.shade, { height: top + 90 }]} />
      {caption && <View pointerEvents="none" style={styles.caption}><PhotoCaption {...caption} bottom={CAPTION_BOTTOM} /></View>}
      <View pointerEvents="box-none" style={[styles.bar, { top: top + 8 }]}>
        <BarButton label={s.cancel} onPress={onCancel} />
        <BarButton label={s.resetPhoto} disabled={!ready} onPress={reset} />
        <BarButton bold label={s.done} disabled={!ready} onPress={() => onDone(framing.get())} />
      </View>
      <View pointerEvents="box-none" style={[styles.bar, { bottom: Math.max(bottom, 12) }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.rotateRight}
          disabled={!ready}
          onPress={turnRight}
          style={({ pressed }) => [styles.button, styles.iconButton, (pressed || !ready) && styles.dimmed]}
        >
          <Image accessible={false} source={ROTATE_RIGHT} style={styles.icon} />
        </Pressable>
        <AngleDial label={s.photoAngle} tilt={tilt} disabled={!ready} onStart={startTilting} onChange={changeTilt} />
        {/* 左のボタンと同じ幅を空け、今の角度を指す線を画面の中央に置く。 */}
        <View pointerEvents="none" style={styles.iconSpace} />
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
      <Text maxFontSizeMultiplier={1.2} style={[styles.label, bold && styles.bold]}>{label}</Text>
    </Pressable>
  );
}

const ICON_BUTTON = 44;

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#000000' },
  frame: { overflow: 'hidden' },
  guide: { opacity: 0.4 },
  shade: {
    position: 'absolute', top: 0, left: 0, right: 0,
    backgroundImage: 'linear-gradient(to bottom, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0))',
  },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  bar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  button: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  iconButton: { width: ICON_BUTTON, paddingHorizontal: 0, alignItems: 'center' },
  iconSpace: { width: ICON_BUTTON },
  icon: { width: 24, height: 24 },
  dimmed: { opacity: 0.5 },
  label: { color: '#ffffff', fontSize: 16 },
  bold: { fontWeight: '700' },
});
