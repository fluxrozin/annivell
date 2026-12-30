import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from './theme.ts';

/** 項目をまとめる枠。null の子は区切り線ごと省く。 */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  if (rows.length === 0) return null;
  return (
    <View style={styles.group}>
      {title !== undefined && <Text accessibilityRole="header" style={[styles.title, { color: theme.secondary }]}>{title}</Text>}
      <View style={[styles.card, { backgroundColor: theme.card }]}>
        {rows.map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={[styles.separator, { backgroundColor: theme.separator }]} />}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

export function ValueRow({ label, value, note }: { label: string; value: string; note?: string | undefined }) {
  const theme = useTheme();
  return (
    <View accessible style={styles.row}>
      <Text style={[styles.label, { color: theme.secondary }]}>{label}</Text>
      <View style={styles.values}>
        <Text style={[styles.value, { color: theme.text }]}>{value}</Text>
        {note !== undefined && <Text style={[styles.note, { color: theme.secondary }]}>{note}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  title: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
  card: { borderRadius: 14, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  // 1行に収まらないときは、値を次の行へ折り返す。
  row: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline',
    columnGap: 16, rowGap: 2, paddingHorizontal: 16, paddingVertical: 12, minHeight: 48,
  },
  label: { fontSize: 16 },
  values: { flexShrink: 1, gap: 2 },
  value: { fontSize: 17, fontVariant: ['tabular-nums'] },
  note: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
