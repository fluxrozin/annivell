import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Person } from '../domain/people/index.ts';
import { Avatar } from './Avatar.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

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
  const { space, avatar, stacked } = useTextScale();
  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={[name, detail, value, note].filter(Boolean).join(', ')}
      onPress={() => onPress(person.id)}
      style={({ pressed }) => [
        styles.row, { paddingVertical: space(10), backgroundColor: pressed ? theme.separator : theme.card },
      ]}
    >
      {showPhoto && <Avatar person={person} size={avatar(44)} showPhoto />}
      <View style={[styles.main, stacked ? { gap: space(4) } : styles.sideBySide]}>
        <View style={[styles.names, { gap: space(2) }]}>
          <Text numberOfLines={stacked ? undefined : 2} style={[styles.name, { color: theme.text }]}>{name}</Text>
          <Text style={[styles.sub, { color: theme.secondary }]}>{detail}</Text>
        </View>
        <View style={[stacked ? styles.stackedValues : styles.values, { rowGap: space(2) }]}>
          <Text style={[styles.value, { color: highlighted ? theme.soon : theme.text }]}>{value}</Text>
          {note !== undefined && <Text style={[styles.sub, { color: theme.secondary }]}>{note}</Text>}
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 64 },
  main: { flex: 1 },
  sideBySide: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  names: { flexShrink: 1, flexGrow: 1 },
  values: { alignItems: 'flex-end', flexShrink: 0 },
  stackedValues: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12 },
  name: { fontSize: 17, fontWeight: '600' },
  value: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  sub: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
