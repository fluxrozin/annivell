import { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { MAX_TILT, roundTilt } from '../domain/photo/framing.ts';

/** 1度あたりの目盛りの間隔。指を約1ポイント動かすと0.1度変わる。 */
const DEGREE_WIDTH = 9;

type Props = Readonly<{
  label: string;
  /** 今の傾き（度） */
  tilt: SharedValue<number>;
  disabled: boolean;
  /** 動かし始めたとき。worklet を渡す */
  onStart: () => void;
  /** 動かした後の傾き。worklet を渡す */
  onChange: (tilt: number) => void;
}>;

/** 目盛りを左右に動かして傾きを選ぶ。中央の線が今の角度を指す。 */
export function AngleDial({ label, tilt, disabled, onStart, onChange }: Props) {
  const startTilt = useSharedValue(0);
  const pan = usePanGesture({
    enabled: !disabled,
    minDistance: 1,
    onActivate: () => {
      'worklet';
      startTilt.set(tilt.get());
      onStart();
    },
    onUpdate: ({ translationX }) => {
      'worklet';
      onChange(roundTilt(startTilt.get() - translationX / DEGREE_WIDTH));
    },
  });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -tilt.get() * DEGREE_WIDTH }] }));

  const [angle, setAngle] = useState(0);
  useAnimatedReaction(
    () => roundTilt(tilt.get()),
    (now, before) => { if (now !== before) scheduleOnRN(setAngle, now); },
  );
  // VoiceOver の上下スワイプ。書いた値をすぐ読み返すので、まとめて画面側のスレッドで行う。
  const step = (degrees: number) => {
    'worklet';
    onStart();
    onChange(roundTilt(Math.round(tilt.get()) + degrees));
  };

  return (
    <GestureDetector gesture={pan}>
      <View
        collapsable={false}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: `${angle.toFixed(1)}°` }}
        accessibilityState={{ disabled }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) => { if (!disabled) scheduleOnUI(step, actionName === 'increment' ? 1 : -1); }}
        style={[styles.dial, disabled && styles.dimmed]}
      >
        <Text allowFontScaling={false} style={styles.angle}>{angle > 0 && '+'}{angle.toFixed(1)}°</Text>
        <View style={styles.window}>
          <Animated.View style={[styles.ticks, slide]}><Ticks /></Animated.View>
          <View style={styles.needle} />
        </View>
      </View>
    </GestureDetector>
  );
}

/** 1度ごとの目盛り。5度ごとに長く、0度は太くする。 */
const Ticks = memo(function Ticks() {
  return Array.from({ length: MAX_TILT * 2 + 1 }, (_, i) => i - MAX_TILT).map((degree) => (
    <View key={degree} style={styles.slot}>
      <View style={[styles.tick, degree % 5 === 0 && styles.major, degree === 0 && styles.zero]} />
    </View>
  ));
});

const styles = StyleSheet.create({
  dial: { flex: 1, height: 56, paddingVertical: 6, borderRadius: 22, overflow: 'hidden', backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  dimmed: { opacity: 0.5 },
  angle: { color: '#ffffff', fontSize: 14, lineHeight: 18, fontWeight: '600', fontVariant: ['tabular-nums'], textAlign: 'center' },
  window: { flex: 1, alignItems: 'center' },
  ticks: { flexDirection: 'row', alignItems: 'flex-end', height: 24, width: (MAX_TILT * 2 + 1) * DEGREE_WIDTH, flexShrink: 0 },
  slot: { width: DEGREE_WIDTH, alignItems: 'center' },
  tick: { width: 1, height: 9, backgroundColor: 'rgba(255, 255, 255, 0.6)' },
  major: { height: 15, backgroundColor: '#ffffff' },
  zero: { width: 3 },
  needle: { position: 'absolute', bottom: 0, width: 2, height: 24, borderRadius: 1, backgroundColor: '#ffd60a' },
});
