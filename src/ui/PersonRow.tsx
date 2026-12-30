import { memo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { Person } from '../domain/people/index.ts';
import { Avatar } from './Avatar.tsx';
import { useTheme } from './theme.ts';

type Props = Readonly<{
  person: Person;
  name: string;
  /** 名前の下に出す日付 */
  detail: string;
  /** 右側の主な値と補足 */
  value: string;
  note?: string | undefined;
  highlighted?: boolean;
  showPhoto: boolean;
  onPress: (id: string) => void;
}>;

export const PersonRow = memo(function PersonRow({
  person, name, detail, value, note, highlighted = false, showPhoto, onPress,
}: Props) {
  const theme = useTheme();
  // 文字を大きくしている場合は、右側の値を名前の下へ回して切れないようにする。
  const stacked = useWindowDimensions().fontScale > 1.3;
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={[name, detail, value, note].filter(Boolean).join(', ')}
      onPress={() => onPress(person.id)}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? theme.separator : theme.card }]}
    >
      {showPhoto && <Avatar person={person} size={44} showPhoto />}
      <View style={[styles.main, stacked ? styles.stacked : styles.sideBySide]}>
        <View style={styles.names}>
          <Text numberOfLines={2} style={[styles.name, { color: theme.text }]}>{name}</Text>
          <Text style={[styles.sub, { color: theme.secondary }]}>{detail}</Text>
        </View>
        <View style={stacked ? undefined : styles.values}>
          <Text style={[styles.value, { color: highlighted ? theme.soon : theme.text }]}>{value}</Text>
          {note !== undefined && <Text style={[styles.sub, { color: theme.secondary }]}>{note}</Text>}
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, minHeight: 64 },
  main: { flex: 1, gap: 4 },
  sideBySide: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stacked: { flexDirection: 'column' },
  names: { flexShrink: 1, flexGrow: 1, gap: 2 },
  values: { alignItems: 'flex-end', gap: 2, flexShrink: 0 },
  name: { fontSize: 17, fontWeight: '600' },
  value: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  sub: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
