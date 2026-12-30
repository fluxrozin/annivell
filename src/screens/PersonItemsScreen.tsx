import { Stack } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { Group, SwitchRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';

/** 人物の画面に出す項目を選ぶ。 */
export function PersonItemsScreen() {
  const theme = useTheme();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
    >
      <Stack.Screen options={{ title: s.personItems }} />
      <Group>
        {i18n.japaneseYear &&
          <SwitchRow label={s.japaneseYear} value={settings.showJapaneseYear} onChange={(showJapaneseYear) => update({ showJapaneseYear })} />}
        <SwitchRow label={s.daysSinceBirth} value={settings.showDaysSinceBirth} onChange={(showDaysSinceBirth) => update({ showDaysSinceBirth })} />
        <SwitchRow label={s.zodiac} value={settings.showZodiac} onChange={(showZodiac) => update({ showZodiac })} />
        <SwitchRow label={s.chineseZodiac} value={settings.showChineseZodiac} onChange={(showChineseZodiac) => update({ showChineseZodiac })} />
        <SwitchRow label={s.phoneAndEmail} value={settings.showContactMethods} onChange={(showContactMethods) => update({ showContactMethods })} />
      </Group>
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
