import { Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from './theme.ts';

export function Button({ title, onPress }: { title: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: theme.accent, opacity: pressed ? 0.7 : 1 }]}
    >
      <Text style={[styles.text, { color: theme.accentText }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12, justifyContent: 'center' },
  text: { fontSize: 17, fontWeight: '600', textAlign: 'center' },
});
