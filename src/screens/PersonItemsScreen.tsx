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
        {i18n.japaneseYearMonth &&
          <SwitchRow label={s.japaneseYear} value={settings.showJapaneseYear} onChange={(showJapaneseYear) => update({ showJapaneseYear })} />}
        {i18n.japaneseCustoms &&
          <SwitchRow label={s.traditionalAge} value={settings.showTraditionalAge} onChange={(showTraditionalAge) => update({ showTraditionalAge })} />}
        <SwitchRow label={s.daysSinceBirth} value={settings.showDaysSinceBirth} onChange={(showDaysSinceBirth) => update({ showDaysSinceBirth })} />
        <SwitchRow label={s.nextTarget} value={settings.showNextMilestone} onChange={(showNextMilestone) => update({ showNextMilestone })} />
        {i18n.japaneseCustoms &&
          <SwitchRow label={s.longevity} value={settings.showLongevity} onChange={(showLongevity) => update({ showLongevity })} />}
      </Group>
      <Group title={s.dayOfBirth}>
        <SwitchRow label={s.zodiac} value={settings.showZodiac} onChange={(showZodiac) => update({ showZodiac })} />
        <SwitchRow label={s.birthstone} value={settings.showBirthstone} onChange={(showBirthstone) => update({ showBirthstone })} />
        <SwitchRow label={s.stemAndZodiac} value={settings.showChineseZodiac} onChange={(showChineseZodiac) => update({ showChineseZodiac })} />
        {i18n.japaneseCustoms &&
          <SwitchRow label={s.season} value={settings.showSeason} onChange={(showSeason) => update({ showSeason })} />}
        <SwitchRow label={s.moon} value={settings.showMoon} onChange={(showMoon) => update({ showMoon })} />
      </Group>
      <Group>
        <SwitchRow label={s.phoneAndEmail} value={settings.showContactMethods} onChange={(showContactMethods) => update({ showContactMethods })} />
      </Group>
    </ScrollView>
  );
}

const styles = StyleSheet.create({ content: { padding: 16, gap: 24 } });
