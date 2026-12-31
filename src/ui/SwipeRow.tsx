import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from './theme.ts';

export type SwipeAction = Readonly<{
  label: string;
  destructive?: boolean;
  /** 実行する前に確かめる。答えを answer に渡す */
  confirm?: (answer: (yes: boolean) => void) => void;
  /** 行が消える動きの後に実行する */
  onPress: () => void;
}>;

type Row = Readonly<{ close: () => void }>;

/** ボタンを出している行。同時に開くのは1行だけにする。 */
let openRow: Row | undefined;

/** 開いている行を閉じる。閉じる行があったかを返す。 */
export function closeOpenRow(): boolean {
  const row = openRow;
  openRow = undefined;
  row?.close();
  return row !== undefined;
}

const BUTTON_WIDTH = 88;
/** 行の幅のこの割合より左で指を離すと、ボタンを押さなくても実行する */
const FULL_SWIPE = 0.5;
/** 指を離した後、その速さでこの秒数だけ進む先を見て、開くか閉じるかを決める */
const PROJECTION_S = 0.15;
const SPRING = { mass: 1, stiffness: 320, damping: 36, overshootClamping: true };
const FLY_MS = 180;
const COLLAPSE_MS = 200;
/** 実行しても行が残っていたら（保存の失敗など）、この時間の後に元へ戻す */
const RESTORE_MS = 400;

/** 左へスワイプすると、右端にボタンを1つ出す行。「メール」と同じく、大きく払って離すとそのまま実行する。 */
export function SwipeRow({ action, enabled = true, children }: { action: SwipeAction; enabled?: boolean; children: ReactNode }) {
  const theme = useTheme();
  /** 行のずれ。左へ動くほど小さい負の値 */
  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const width = useSharedValue(0);
  const fullHeight = useSharedValue(0);
  /** 消えるときに縮める高さ。負の間は中身に合わせる */
  const height = useSharedValue(-1);
  const dragging = useSharedValue(false);
  /** 0から1。1なら、今離すと実行する */
  const armed = useSharedValue(0);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const restoring = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [row] = useState<Row>(() => ({
    close: () => {
      setOpened(false);
      x.set(withSpring(0, SPRING));
    },
  }));
  useEffect(() => () => {
    clearTimeout(restoring.current);
    if (openRow === row) openRow = undefined;
  }, [row]);

  const onDragStart = () => {
    if (openRow !== row) closeOpenRow();
    openRow = row;
  };
  const onSettled = (open: boolean) => {
    setOpened(open);
    if (!open && openRow === row) openRow = undefined;
  };

  const restore = () => {
    setBusy(false);
    height.set(-1);
    row.close();
  };
  const run = () => {
    action.onPress();
    restoring.current = setTimeout(restore, RESTORE_MS);
  };
  /** 行を左へ飛ばし、すき間を詰めてから実行する。 */
  const removeRow = () => {
    x.set(withTiming(-width.get(), { duration: FLY_MS }));
    height.set(fullHeight.get());
    height.set(withTiming(0, { duration: COLLAPSE_MS }, () => {
      'worklet';
      scheduleOnRN(run);
    }));
  };
  const commit = () => {
    if (busy) return;
    setBusy(true);
    setOpened(false);
    if (openRow === row) openRow = undefined;
    if (action.confirm) action.confirm((yes) => { if (yes) removeRow(); else restore(); });
    else removeRow();
  };

  const pan = usePanGesture({
    enabled: enabled && !busy,
    activeOffsetX: [-10, 10],
    failOffsetY: [-10, 10],
    onActivate: ({ translationX }) => {
      'worklet';
      // 動き始めの遊びの分だけ、行が指から飛ばないようにする。
      start.set(x.get() - translationX);
      dragging.set(true);
      scheduleOnRN(onDragStart);
    },
    onUpdate: ({ translationX }) => {
      'worklet';
      x.set(Math.max(-width.get(), Math.min(0, start.get() + translationX)));
    },
    onDeactivate: ({ velocityX, canceled }) => {
      'worklet';
      dragging.set(false);
      if (!canceled && -x.get() > width.get() * FULL_SWIPE) {
        x.set(withTiming(-width.get(), { duration: FLY_MS }));
        scheduleOnRN(commit);
        return;
      }
      const open = !canceled && -(x.get() + velocityX * PROJECTION_S) > BUTTON_WIDTH / 2;
      x.set(withSpring(open ? -BUTTON_WIDTH : 0, { ...SPRING, velocity: velocityX }));
      scheduleOnRN(onSettled, open);
    },
  });

  // 離すと実行される位置を越えたら、ボタンの文字を左端へ寄せて知らせる。
  useAnimatedReaction(
    () => dragging.get() && width.get() > 0 && -x.get() > width.get() * FULL_SWIPE,
    (now, before) => {
      if (dragging.get() && now !== before) armed.set(withTiming(now ? 1 : 0, { duration: 150 }));
      else if (x.get() === 0) armed.set(0);
    },
  );

  const container = useAnimatedStyle(() => ({ height: height.get() < 0 ? 'auto' : height.get() }));
  const content = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const button = useAnimatedStyle(() => ({ width: -x.get() }));
  const label = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.max(0, -x.get() - BUTTON_WIDTH) * (1 - armed.get()) }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        onLayout={({ nativeEvent: { layout } }) => {
          width.set(layout.width);
          if (height.get() < 0) fullHeight.set(layout.height);
        }}
        style={[styles.container, container]}
      >
        {/* 行の外に隠れているので読み上げない。同じ操作は、行の「メニューを開く」からできる。 */}
        <Animated.View
          accessibilityElementsHidden
          style={[styles.button, { backgroundColor: action.destructive ? theme.destructive : theme.secondary }, button]}
        >
          <Pressable disabled={busy} onPress={commit} style={({ pressed }) => [StyleSheet.absoluteFill, pressed && styles.pressed]}>
            <Animated.View style={[styles.labelBox, label]}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color: theme.card }]}>{action.label}</Text>
            </Animated.View>
          </Pressable>
        </Animated.View>
        <Animated.View style={content}>
          {children}
          {/* 開いている間に行を押したら、詳細を開かずに閉じる。 */}
          {opened && (
            <View accessibilityElementsHidden style={StyleSheet.absoluteFill}>
              <Pressable onPress={closeOpenRow} style={StyleSheet.absoluteFill} />
            </View>
          )}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  button: { position: 'absolute', top: 0, bottom: 0, right: 0, overflow: 'hidden' },
  pressed: { opacity: 0.7 },
  labelBox: { position: 'absolute', top: 0, bottom: 0, left: 0, width: BUTTON_WIDTH, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 16, fontWeight: '600' },
});
