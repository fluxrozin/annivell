import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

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
};

export function ValueRow({ label, value, symbol, note }: ValueRowProps) {
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <View
      accessible
      accessibilityLabel={[label, value, note].filter(Boolean).join(', ')}
      style={[styles.row, { paddingVertical: space(12) }]}
    >
      <View style={[styles.line, { rowGap: space(2) }]}>
        <Text style={[styles.label, { color: theme.secondary }]}>{label}</Text>
        <View style={[styles.values, { gap: space(2) }]}>
          <Text style={[styles.value, { color: theme.text }]}>{value}{symbol !== undefined && ` (${symbol})`}</Text>
          {note !== undefined && <Text style={[styles.note, { color: theme.secondary }]}>{note}</Text>}
        </View>
      </View>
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
  label: { flexShrink: 1, fontSize: 16 },
  values: { flexShrink: 1 },
  value: { fontSize: 17, fontVariant: ['tabular-nums'] },
  note: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
