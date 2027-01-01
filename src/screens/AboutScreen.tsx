import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { Group, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** バージョンと、データの扱いの説明。 */
export function AboutScreen() {
  const theme = useTheme();
  const { space } = useTextScale();
  const { s } = useSettings().i18n;
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
        <Group title={s.appName}><ValueRow label={s.version} value={Constants.expoConfig?.version ?? '-'} /></Group>
        <Group title={s.privacy}>
          {s.privacyItems.map(([title, body]) => (
            <View key={title} accessible style={[styles.item, { paddingVertical: space(12), gap: space(4) }]}>
              <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
              <Text style={[styles.body, { color: theme.secondary }]}>{body}</Text>
            </View>
          ))}
        </Group>
      </ScrollView>
      <Stack.Screen options={{ title: s.about }} />
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  item: { paddingHorizontal: 16 },
  title: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 22 },
});
