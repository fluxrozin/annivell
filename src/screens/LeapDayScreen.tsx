import { Stack } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { ChoiceRow, Group } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';

/** 2月29日の誕生日と記念日を、平年にどちらの日とするかを選ぶ。 */
export function LeapDayScreen() {
  const theme = useTheme();
  const { settings: { leapDayPolicy }, update, i18n: { s } } = useSettings();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen options={{ title: s.leapDay }} />
      <Group footer={s.leapDayNote}>
        <ChoiceRow label={s.leapDayFeb28} selected={leapDayPolicy === 'feb28'} onPress={() => update({ leapDayPolicy: 'feb28' })} />
        <ChoiceRow label={s.leapDayMar1} selected={leapDayPolicy === 'mar1'} onPress={() => update({ leapDayPolicy: 'mar1' })} />
      </Group>
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
