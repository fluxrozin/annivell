import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { closeOpenRow, SwipeRow, type SwipeAction } from './SwipeRow.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

type Props = Readonly<{
  testID?: string;
  /** 左端に出す写真など */
  leading?: ReactNode;
  title: string;
  detail?: string | undefined;
  /** 右側の主な値と補足 */
  value?: string | undefined;
  note?: string | undefined;
  highlighted?: boolean;
  /** 名前の後に星を付ける */
  favorite?: boolean;
  onPress: () => void;
  /** 長押ししたときのメニュー */
  onMenu?: (() => void) | undefined;
  /** 左へスワイプしたときに出すボタン。VoiceOver でも使えるよう、onMenu にも同じ操作を入れる */
  swipe?: SwipeAction | undefined;
  /** 複数選択の間だけ渡す。左端に丸を出し、長押しとスワイプを止める */
  selected?: boolean | undefined;
}>;

/** 一覧の1行。画面の幅に対して文字が大きいときは、右側の値を下へ回す。 */
export function ListRow({ testID, leading, title, detail, value, note, highlighted = false, favorite = false, onPress, onMenu: menu, swipe, selected }: Props) {
  const { s } = useSettings().i18n;
  const theme = useTheme();
  const { space, stacked } = useTextScale();
  const selecting = selected !== undefined;
  const onMenu = selecting ? undefined : menu;
  const checkColors = selected ? { borderColor: theme.accent, backgroundColor: theme.accent } : { borderColor: theme.placeholder };
  const checkMark = (fontSize: number) => (
    <Text allowFontScaling={false} style={{ fontSize, fontWeight: '700', color: theme.accentText }}>✓</Text>
  );
  const row = (
    <Pressable
      testID={testID}
      accessible
      accessibilityRole={selecting ? 'checkbox' : 'button'}
      accessibilityState={selecting ? { checked: selected } : undefined}
      accessibilityLabel={[title, favorite && s.isFavorite, detail, value, note].filter(Boolean).join(', ')}
      // ほかの行のボタンが出ている間は、まずそれを閉じる。
      onPress={() => { if (!closeOpenRow()) onPress(); }}
      onLongPress={onMenu}
      // VoiceOver では長押しに気づきにくいので、操作の一覧からも開けるようにする。
      accessibilityActions={onMenu ? [{ name: 'menu', label: s.showMenu }] : undefined}
      onAccessibilityAction={({ nativeEvent }) => { if (nativeEvent.actionName === 'menu') onMenu?.(); }}
      style={({ pressed }) => [
        styles.row, { paddingVertical: space(10), backgroundColor: pressed ? theme.separator : theme.card },
      ]}
    >
      {/* 写真があれば、選択中はその場所を丸に変え、行の位置を動かさない。 */}
      {leading ? (
        <View>
          <View style={selecting && styles.hidden}>{leading}</View>
          {selecting && <View style={[StyleSheet.absoluteFill, styles.check, checkColors]}>{selected && checkMark(22)}</View>}
        </View>
      ) : selecting && <View style={[styles.check, styles.smallCheck, checkColors]}>{selected && checkMark(14)}</View>}
      <View style={[styles.main, stacked ? { gap: space(4) } : styles.sideBySide]}>
        <View style={[styles.titles, { gap: space(2) }]}>
          <Text numberOfLines={stacked ? undefined : 2} style={[styles.title, { color: theme.text }]}>
            {title}{favorite && <Text style={{ color: theme.accent }}>{'\u00a0★'}</Text>}
          </Text>
          {detail !== undefined && <Text style={[styles.sub, { color: theme.secondary }]}>{detail}</Text>}
        </View>
        <View style={[stacked ? styles.stackedValues : styles.values, { rowGap: space(2) }]}>
          {value !== undefined &&
            <Text style={[styles.value, !stacked && styles.right, { color: highlighted ? theme.soon : theme.text }]}>{value}</Text>}
          {note !== undefined &&
            <Text style={[styles.sub, !stacked && styles.right, { color: theme.secondary }]}>{note}</Text>}
        </View>
      </View>
    </Pressable>
  );
  return swipe ? <SwipeRow action={swipe} enabled={!selecting}>{row}</SwipeRow> : row;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 64 },
  check: { borderRadius: 999, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  smallCheck: { width: 24, height: 24 },
  hidden: { opacity: 0 },
  main: { flex: 1 },
  sideBySide: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titles: { flexShrink: 1, flexGrow: 1 },
  // 「11周年 · 4,000日目」のような長い補足は折り返し、題名の幅を残す。
  values: { alignItems: 'flex-end', flexShrink: 0, maxWidth: '55%' },
  stackedValues: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 },
  title: { fontSize: 17, fontWeight: '600' },
  value: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  sub: { fontSize: 14, fontVariant: ['tabular-nums'] },
  right: { textAlign: 'right' },
});
