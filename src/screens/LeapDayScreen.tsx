import { Stack } from 'expo-router';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { PageScroll } from '../ui/PageScroll.tsx';
import { ChoiceRow, Group } from '../ui/Rows.tsx';

/** 2月29日の誕生日と記念日を、平年にどちらの日とするかを選ぶ。 */
export function LeapDayScreen() {
  const { settings: { leapDayPolicy }, update, i18n: { s } } = useSettings();
  return (
    <PageScroll>
      <Stack.Screen options={{ title: s.leapDay }} />
      <Group footer={s.leapDayNote}>
        <ChoiceRow label={s.leapDayFeb28} selected={leapDayPolicy === 'feb28'} onPress={() => update({ leapDayPolicy: 'feb28' })} />
        <ChoiceRow label={s.leapDayMar1} selected={leapDayPolicy === 'mar1'} onPress={() => update({ leapDayPolicy: 'mar1' })} />
      </Group>
    </PageScroll>
  );
}
