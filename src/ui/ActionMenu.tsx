import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

export type MenuItem = Readonly<{ label: string; destructive?: boolean; onSelect: () => void }>;
type Menu = Readonly<{ title: string; items: readonly MenuItem[] }>;
type ShowMenu = (title: string, items: readonly MenuItem[]) => void;

const ActionMenuContext = createContext<ShowMenu | undefined>(undefined);

/** 画面の下から引き上がるメニューを開く関数を返す。 */
export function useActionMenu(): ShowMenu {
  const show = useContext(ActionMenuContext);
  if (!show) throw new Error('ActionMenuProvider is missing');
  return show;
}

export function ActionMenuProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<Menu>();
  const [visible, setVisible] = useState(false);
  const selected = useRef<MenuItem>(undefined);

  const show = useCallback<ShowMenu>((title, items) => {
    selected.current = undefined;
    setMenu({ title, items });
    setVisible(true);
  }, []);
  const onClosed = useCallback((item?: MenuItem) => {
    selected.current = item;
    setVisible(false);
  }, []);
  // メニューが残っている間は、iOS が次の画面や確認を表示できない。閉じきってから、選んだ操作をする。
  const onDismiss = () => {
    const item = selected.current;
    selected.current = undefined;
    setMenu(undefined);
    item?.onSelect();
  };

  return (
    <ActionMenuContext value={show}>
      {children}
      {menu && (
        <MenuModal menu={menu} visible={visible} onClosed={onClosed} onDismiss={onDismiss} />
      )}
    </ActionMenuContext>
  );
}

const OPEN_MS = 260;
const CLOSE_MS = 200;
/** これより下へ動かすか、これより速く払うと閉じる */
const CLOSE_DISTANCE = 80;
const CLOSE_VELOCITY = 800;

type MenuModalProps = Readonly<{ menu: Menu; visible: boolean; onClosed: (item?: MenuItem) => void; onDismiss: () => void }>;

function MenuModal({ menu, visible, onClosed, onDismiss }: MenuModalProps) {
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const window = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const maxHeight = window.height - top - 24;
  /** メニューの高さと、開ききった位置から下へずらす量 */
  const height = useSharedValue(window.height);
  const offset = useSharedValue(window.height);
  const opened = useRef(false);
  const closing = useRef(false);
  const [scrolls, setScrolls] = useState(false);

  // 選んだ項目は関数を含むので、動きを計算するスレッドには渡さず、ここで覚えておく。
  const chosen = useRef<MenuItem>(undefined);
  const finish = () => onClosed(chosen.current);
  const close = (item?: MenuItem) => {
    if (closing.current) return;
    closing.current = true;
    chosen.current = item;
    offset.set(withTiming(height.get(), { duration: CLOSE_MS }, () => {
      'worklet';
      scheduleOnRN(finish);
    }));
  };
  const pan = usePanGesture({
    // 文字が大きく、項目が画面に収まらないときは、上下の動きをスクロールに使う。
    enabled: !scrolls,
    activeOffsetY: [-10, 10],
    onUpdate: ({ translationY }) => {
      'worklet';
      offset.set(Math.max(0, translationY));
    },
    onDeactivate: ({ translationY, velocityY }) => {
      'worklet';
      if (translationY > CLOSE_DISTANCE || velocityY > CLOSE_VELOCITY) scheduleOnRN(close);
      else offset.set(withTiming(0, { duration: CLOSE_MS }));
    },
  });
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: offset.get() }] }));
  const shade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - offset.get() / height.get()) }));

  const row = (label: string, color: string, onPress: () => void, bold = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.item, { paddingVertical: space(12) }, pressed && { backgroundColor: theme.separator }]}
    >
      <Text style={[styles.label, bold && styles.bold, { color }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={() => close()} onDismiss={onDismiss}>
      <GestureHandlerRootView style={styles.screen}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]}>
          <Pressable accessibilityRole="button" accessibilityLabel={s.close} onPress={() => close()} style={styles.screen} />
        </Animated.View>
        <GestureDetector gesture={pan}>
          <Animated.View
            accessibilityViewIsModal
            onAccessibilityEscape={() => close()}
            onLayout={({ nativeEvent }) => {
              height.set(nativeEvent.layout.height);
              if (opened.current) return;
              opened.current = true;
              offset.set(nativeEvent.layout.height);
              offset.set(withTiming(0, { duration: OPEN_MS }));
            }}
            style={[styles.sheet, { maxHeight, paddingBottom: Math.max(bottom, 12), backgroundColor: theme.background }, sheet]}
          >
            <View style={[styles.grabber, { backgroundColor: theme.disabled }]} />
            <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, { color: theme.secondary }]}>{menu.title}</Text>
            <ScrollView
              scrollEnabled={scrolls}
              onContentSizeChange={(_, content) => setScrolls(content > maxHeight - bottom - 100)}
              style={styles.list}
              contentContainerStyle={styles.groups}
            >
              <View style={[styles.card, { backgroundColor: theme.card }]}>
                {/* close は押したときにだけ呼ぶ */}
                {/* oxlint-disable-next-line react/refs */}
                {menu.items.map((item, i) => (
                  <View key={item.label}>
                    {i > 0 && <View style={[styles.separator, { backgroundColor: theme.separator }]} />}
                    {row(item.label, item.destructive ? theme.destructive : theme.accent, () => close(item))}
                  </View>
                ))}
              </View>
              <View style={[styles.card, { backgroundColor: theme.card }]}>
                {/* oxlint-disable-next-line react/refs */}
                {row(s.cancel, theme.text, () => close(), true)}
              </View>
            </ScrollView>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  shade: { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginTop: 8 },
  title: { fontSize: 15, fontWeight: '600', textAlign: 'center', paddingHorizontal: 24, paddingVertical: 12 },
  list: { flexGrow: 0, flexShrink: 1 },
  groups: { gap: 10, paddingHorizontal: 16, paddingBottom: 4 },
  card: { borderRadius: 14, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  item: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 16 },
  label: { fontSize: 17, textAlign: 'center' },
  bold: { fontWeight: '600' },
});
