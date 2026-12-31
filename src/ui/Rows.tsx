import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

/** 項目をまとめる枠。null の子は区切り線ごと省く。 */
export function Group({ title, footer, children }: { title?: string; footer?: string | undefined; children: ReactNode }) {
  const theme = useTheme();
  const { space } = useTextScale();
  const rows = Children.toArray(children);
  if (rows.length === 0) return null;
  return (
    <View style={{ gap: space(8) }}>
      {title !== undefined && <Text accessibilityRole="header" style={[styles.title, { color: theme.secondary }]}>{title}</Text>}
      <View style={[styles.card, { backgroundColor: theme.card }]}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={[styles.separator, { backgroundColor: theme.separator }]} />}
            {row}
          </Fragment>
        ))}
      </View>
      {footer !== undefined && <Text style={[styles.footer, { color: theme.secondary }]}>{footer}</Text>}
    </View>
  );
}

type ValueRowProps = {
  label: string;
  value: string;
  /** 値の後に括弧で添える飾りの記号。読み上げには含めない。 */
  symbol?: string;
  note?: string | undefined;
  highlighted?: boolean;
  /** 値を押したときの動作 */
  onPress?: () => void;
};

export function ValueRow({ label, value, symbol, note, highlighted = false, onPress }: ValueRowProps) {
  const theme = useTheme();
  const { space, stacked } = useTextScale();
  // 値が下の行へ回るほど文字が大きいときは、見出しと左端をそろえる。
  const align = !stacked && styles.right;
  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={[label, value, note].filter(Boolean).join(', ')}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { paddingVertical: space(12) }, pressed && { backgroundColor: theme.separator }]}
    >
      <View style={[styles.line, note !== undefined && styles.centered, { rowGap: space(2) }]}>
        <Text style={[styles.label, { color: theme.secondary }]}>{label}</Text>
        <View style={[styles.values, !stacked && styles.pushedRight, { gap: space(2) }]}>
          <Text style={[styles.value, align, { color: onPress ? theme.accent : highlighted ? theme.soon : theme.text }]}>{value}{symbol !== undefined && ` (${symbol})`}</Text>
          {note !== undefined && <Text style={[styles.note, align, { color: theme.secondary }]}>{note}</Text>}
        </View>
      </View>
    </Pressable>
  );
}

export function ChoiceRow({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.control, { paddingVertical: space(10) }, pressed && { backgroundColor: theme.separator }]}
    >
      <Text style={[styles.action, { color: theme.text }]}>{label}</Text>
      {selected && <Text accessibilityElementsHidden style={[styles.check, { color: theme.accent }]}>✓</Text>}
    </Pressable>
  );
}

/** 見出しの右に、日付の選択などの操作部品を置く行。 */
export function ControlRow({ label, children }: { label: string; children: ReactNode }) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <View style={[styles.control, styles.wrap, { paddingVertical: space(8) }]}>
      <Text style={[styles.action, { color: theme.text }]}>{label}</Text>
      {children}
    </View>
  );
}

/** 別の画面を開く行。 */
export function NavigationRow({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={value === undefined ? label : `${label}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.control, { paddingVertical: space(10) }, pressed && { backgroundColor: theme.separator }]}
    >
      <Text style={[styles.action, { color: theme.text }]}>{label}</Text>
      <Text style={[styles.action, { color: theme.secondary }]}>{value !== undefined && `${value} `}›</Text>
    </Pressable>
  );
}

export function LinkRow({ label, destructive = false, onPress }: { label: string; destructive?: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.control, { paddingVertical: space(10) }, pressed && { backgroundColor: theme.separator }]}
    >
      <Text style={[styles.action, { color: destructive ? theme.destructive : theme.accent }]}>{label}</Text>
    </Pressable>
  );
}

/** ✕ を押すと外せる行。 */
export function RemovableRow({ label, removeLabel, onRemove }: { label: string; removeLabel: string; onRemove: () => void }) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <View style={[styles.control, { paddingVertical: space(4) }]}>
      <Text style={[styles.action, { color: theme.text }]}>{label}</Text>
      <Pressable
        accessibilityRole="button" accessibilityLabel={removeLabel} hitSlop={8} onPress={onRemove}
        style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
      >
        <Text maxFontSizeMultiplier={1.5} style={[styles.action, { color: theme.secondary }]}>✕</Text>
      </Pressable>
    </View>
  );
}

export function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <View style={[styles.control, { paddingVertical: space(10) }]}>
      <Text style={[styles.action, { color: theme.text }]}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: theme.accent }} />
    </View>
  );
}

type InputRowProps = Omit<TextInputProps, 'style'> & Readonly<{
  /** 省くと、欄の幅いっぱいを入力に使う */
  label?: string;
  name: string;
  /** 入力した値のすぐ後ろに出す単位。空欄のときは出さない */
  unit?: string;
  /** 入力した値の読み取り方などの補足。error があれば、そちらだけを出す */
  note?: string | undefined;
  error?: string | undefined;
}>;

/** 文字の入力欄。name は読み上げ用の名前。 */
export function InputRow({ label, name, unit, note, error, multiline = false, ...input }: InputRowProps) {
  const theme = useTheme();
  const { space } = useTextScale();
  const below = error ?? note;
  return (
    <View style={[styles.row, { paddingVertical: space(10), rowGap: space(4) }]}>
      <View style={styles.input}>
        {label !== undefined && <Text style={[styles.action, { color: theme.text }]}>{label}</Text>}
        <TextInput
          {...input}
          accessibilityLabel={below === undefined ? name : `${name}, ${below}`}
          multiline={multiline}
          placeholderTextColor={theme.placeholder}
          selectionColor={theme.accent}
          style={[
            styles.field, { color: theme.text }, label !== undefined && styles.fieldRight, multiline && { minHeight: space(88) },
          ]}
        />
        {unit !== undefined && !!input.value &&
          <Text accessible={false} style={[styles.action, styles.unit, { color: theme.text }]}>{unit}</Text>}
      </View>
      {below !== undefined &&
        <Text style={[styles.note, error === undefined && label !== undefined && styles.right, { color: error === undefined ? theme.secondary : theme.destructive }]}>{below}</Text>}
    </View>
  );
}

/** 2〜3個から1つを選ぶ。 */
export function Segments<T extends string>({ options, value, onChange }: {
  options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void;
}) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <View accessibilityRole="radiogroup" style={[styles.segments, { backgroundColor: theme.separator }]}>
      {options.map(([key, label]) => (
        <Pressable
          key={key}
          accessibilityRole="radio"
          accessibilityState={{ checked: key === value }}
          onPress={() => onChange(key)}
          style={[styles.segment, { paddingVertical: space(8) }, key === value && { backgroundColor: theme.card }]}
        >
          <Text style={[styles.segmentText, { color: key === value ? theme.text : theme.secondary }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
  footer: { fontSize: 14, lineHeight: 20, paddingHorizontal: 16 },
  card: { borderRadius: 14, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  // 最小の高さで余った分は、外側の枠で上下均等に分ける。折り返す行に直接 minHeight を付けると、余りがすべて下に付く。
  row: { justifyContent: 'center', paddingHorizontal: 16, minHeight: 48 },
  // 1行に収まらないときは、値を次の行へ折り返す。
  line: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline',
    columnGap: 16,
  },
  // 値の下に補足があるときは、見出しを2行の中央にそろえる。
  centered: { alignItems: 'center' },
  label: { flexShrink: 1, fontSize: 16 },
  values: { flexShrink: 1 },
  // 見出しの次の行へ折り返しても、右端にそろえる。
  pushedRight: { marginLeft: 'auto' },
  value: { fontSize: 17, fontVariant: ['tabular-nums'] },
  note: { fontSize: 14, fontVariant: ['tabular-nums'] },
  right: { textAlign: 'right' },
  control: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, paddingHorizontal: 16, minHeight: 48,
  },
  wrap: { flexWrap: 'wrap', gap: 8 },
  action: { flexShrink: 1, fontSize: 17 },
  remove: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  check: { fontSize: 18, fontWeight: '700' },
  input: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  field: { flex: 1, minWidth: 96, padding: 0, fontSize: 17 },
  // 欄どうしの間隔を詰め、数字と続けて読めるようにする。
  unit: { marginLeft: -14 },
  fieldRight: { textAlign: 'right' },
  segments: { flexDirection: 'row', borderRadius: 10, padding: 2 },
  segment: { flex: 1, minHeight: 40, borderRadius: 8, paddingHorizontal: 8, justifyContent: 'center' },
  segmentText: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
});
