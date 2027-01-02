import { requireNativeView } from 'expo';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

export type MenuSection = Readonly<{
  title: string;
  /** 見出しだけを出し、押すと項目を開く */
  folded?: boolean;
  options: readonly Readonly<{ key: string; label: string; selected: boolean; onSelect: () => void }>[];
}>;

type NativeProps = Readonly<{
  symbol: string;
  label: string;
  color: string;
  /** 設定の行に重ねる。記号とメニューを右端に寄せる */
  trailing?: boolean;
  sections: readonly Readonly<{ title: string; folded: boolean; options: readonly Readonly<{ id: string; label: string; selected: boolean }>[] }>[];
  onSelectOption: (event: { nativeEvent: { id: string } }) => void;
  style: StyleProp<ViewStyle>;
}>;

const NativeMenuButton = requireNativeView<NativeProps>('MenuButton');

/**
 * 一覧の右上に置くメニュー。Stack.Toolbar.View の中で使う。
 * Stack.Toolbar.Menu は、メニューの外をタップすると下の行まで反応するため使わない。
 */
export function MenuButton({ label, filtering = false, sections }: Readonly<{
  label: string;
  /** 絞り込んでいる間は、一部だけが見えていることをボタンの形で示す */
  filtering?: boolean;
  sections: readonly MenuSection[];
}>) {
  const { accent } = useTheme();
  const options = sections.flatMap((section, index) =>
    section.options.map((option) => ({ ...option, id: `${index}:${option.key}` })));
  return (
    <NativeMenuButton
      symbol={filtering ? 'line.3.horizontal.decrease.circle.fill' : 'line.3.horizontal.decrease'}
      label={label}
      color={accent}
      sections={sections.map((section, index) => ({
        title: section.title,
        folded: section.folded ?? false,
        options: section.options.map(({ key, label, selected }) => ({ id: `${index}:${key}`, label, selected })),
      }))}
      onSelectOption={({ nativeEvent }) => options.find(({ id }) => id === nativeEvent.id)?.onSelect()}
      style={{ width: 36, height: 36 }}
    />
  );
}

/** 今の値を右に出し、行を押すと iOS 標準のメニューから1つを選ぶ行。 */
export function MenuRow<T extends string>({ label, options, value, onChange }: Readonly<{
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void;
}>) {
  const { text, secondary } = useTheme();
  const { space } = useTextScale();
  const current = options.find(([key]) => key === value)?.[1] ?? '';
  return (
    <View style={[styles.row, { paddingVertical: space(10) }]}>
      {/* 読み上げは、重ねたボタンに任せる。 */}
      <View accessibilityElementsHidden style={styles.line}>
        <Text style={[styles.label, { color: text }]}>{label}</Text>
        <Text style={[styles.value, { color: secondary }]}>{current}</Text>
      </View>
      <NativeMenuButton
        trailing
        symbol="chevron.up.chevron.down"
        label={`${label}, ${current}`}
        color={secondary}
        sections={[{ title: '', folded: false, options: options.map(([id, name]) => ({ id, label: name, selected: id === value })) }]}
        onSelectOption={({ nativeEvent }) => {
          const chosen = options.find(([key]) => key === nativeEvent.id);
          if (chosen) onChange(chosen[0]);
        }}
        style={styles.overRow}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // 折り返す行に直接 minHeight を付けると、余りが下に付いて文字が上へずれる。外側の枠で中央にそろえる。
  row: { justifyContent: 'center', paddingHorizontal: 16, minHeight: 48 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  label: { flexShrink: 1, fontSize: 17 },
  // 右の余白は、重ねたボタンが描く上下の矢印の分。
  value: { flexShrink: 1, marginLeft: 'auto', paddingRight: 20, fontSize: 17 },
  overRow: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 16 },
});
