import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { useHideTabBar } from './TabBarVisibility.tsx';
import { useTheme } from './theme.ts';
import type { Selection } from './useSelection.ts';

export type BulkAction = Readonly<{
  /** ボタンに出す短い名前と、読み上げ用の名前 */
  label: string;
  description: string;
  destructive?: boolean;
  onPress: () => void;
}>;

/**
 * 一覧の上のボタン。左上は追加と選択、右上はそのほか（children）。選択中は、すべて選択と完了に替える。
 * 右に3つ並べると題名の幅が狭くなるため、追加は左に置く。
 */
export function SelectionToolbars({ selection, available, addButton, children }: Readonly<{
  selection: Selection;
  /** 選べるものがあるか */
  available: boolean;
  addButton: ReactNode;
  children: ReactNode;
}>) {
  const { s } = useSettings().i18n;
  if (selection.active) {
    return (
      <>
        <Stack.Toolbar placement="left">
          <Stack.Toolbar.Button onPress={selection.toggleAll}>{selection.allSelected ? s.deselectAll : s.selectAll}</Stack.Toolbar.Button>
        </Stack.Toolbar>
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button onPress={selection.finish}>{s.done}</Stack.Toolbar.Button>
        </Stack.Toolbar>
      </>
    );
  }
  return (
    <>
      <Stack.Toolbar placement="left">
        {addButton}
        {available && <Stack.Toolbar.Button onPress={selection.start}>{s.select}</Stack.Toolbar.Button>}
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">{children}</Stack.Toolbar>
    </>
  );
}

/** 選択中だけ、タブバーの代わりに画面の下へ出す一括操作。 */
export function SelectionBar({ disabled, actions }: { disabled: boolean; actions: readonly BulkAction[] }) {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  useHideTabBar();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(bottom, 12), backgroundColor: theme.card, borderTopColor: theme.separator }]}>
      {actions.map(({ label, description, destructive, onPress }) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          accessibilityLabel={description}
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={onPress}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            maxFontSizeMultiplier={1.5}
            style={[styles.label, { color: disabled ? theme.disabled : destructive ? theme.destructive : theme.accent }]}
          >
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', paddingTop: 4, borderTopWidth: StyleSheet.hairlineWidth },
  button: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  pressed: { opacity: 0.5 },
  label: { fontSize: 17, textAlign: 'center' },
});
