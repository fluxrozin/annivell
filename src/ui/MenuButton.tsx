import { requireNativeView } from 'expo';
import type { StyleProp, ViewStyle } from 'react-native';

import { useTheme } from './theme.ts';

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
