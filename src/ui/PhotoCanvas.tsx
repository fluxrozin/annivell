import { useState, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { GestureDetector, type useSimultaneousGestures } from 'react-native-gesture-handler';
import { useAnimatedReaction, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { MOVES, roundPlace, stepMove, stepZoom, type Move, type PhotoFraming, type Size } from '../domain/photo/framing.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';

type Props = Readonly<{
  gesture: ReturnType<typeof useSimultaneousGestures>;
  framing: SharedValue<PhotoFraming>;
  frame: Size;
  disabled: boolean;
  children: ReactNode;
}>;

/** 写真を動かす面。指を使えなくても調整できるよう、VoiceOver の上下スワイプで拡大し、操作の一覧から上下左右へ動かせる。 */
export function PhotoCanvas({ gesture, framing, frame, disabled, children }: Props) {
  const { s } = useSettings().i18n;
  const [place, setPlace] = useState(() => roundPlace(framing.get()));
  // 丸めた値が変わったときだけ描き直し、指の動きを遅らせない。
  useAnimatedReaction(
    () => roundPlace(framing.get()),
    (now, before) => { if (now.zoom !== before?.zoom || now.x !== before.x || now.y !== before.y) scheduleOnRN(setPlace, now); },
  );
  const announce = (now: PhotoFraming) => {
    const { zoom, x, y } = roundPlace(now);
    AccessibilityInfo.announceForAccessibility(s.photoPlace(zoom, x, y));
  };
  const zoomBy = (larger: boolean) => {
    'worklet';
    framing.set(stepZoom(framing.get(), frame, larger));
  };
  // 動かす操作では iOS が値を読まないので、動けなかったときも含めて、今の位置を読み上げる。
  const moveTo = (move: Move) => {
    'worklet';
    const next = stepMove(framing.get(), frame, move);
    framing.set(next);
    scheduleOnRN(announce, next);
  };
  const onAction = (name: string) => {
    if (disabled) return;
    const move = MOVES.find((m) => m === name);
    if (move) scheduleOnUI(moveTo, move);
    else scheduleOnUI(zoomBy, name === 'increment');
  };

  return (
    <GestureDetector gesture={gesture}>
      <View
        collapsable={false}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={s.photo}
        accessibilityHint={s.adjustHint}
        accessibilityValue={{ text: s.photoPlace(place.zoom, place.x, place.y) }}
        accessibilityState={{ disabled }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, ...MOVES.map((name) => ({ name, label: s.movePhoto[name] }))]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) => onAction(actionName)}
        style={[StyleSheet.absoluteFill, styles.canvas]}
      >
        {children}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ canvas: { overflow: 'hidden' } });
