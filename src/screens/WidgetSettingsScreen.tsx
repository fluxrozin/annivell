import { Stack } from 'expo-router';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { PageScroll } from '../ui/PageScroll.tsx';
import { Group, LinkRow, SwitchRow } from '../ui/Rows.tsx';
import { retryWidgetUpdate, useWidgetUpdateStatus } from '../widget/updateStatus.ts';

/** ウィジェットに何を出すか。連絡先の名前を写すことになるので、選んだものだけを渡す。 */
export function WidgetSettingsScreen() {
  const { settings: { widgetPeople, widgetEvents, hideNamesOnLock }, update, i18n: { s } } = useSettings();
  const { failed } = useWidgetUpdateStatus();
  return (
    <>
      <PageScroll gap={28}>
        {failed && <Group footer={s.widgetsFailed}><LinkRow label={s.tryAgain} onPress={retryWidgetUpdate} /></Group>}
        <Group footer={s.widgetNote}>
          <SwitchRow label={s.widgetPeople} value={widgetPeople} onChange={(on) => update({ widgetPeople: on })} />
          <SwitchRow label={s.widgetEvents} value={widgetEvents} onChange={(on) => update({ widgetEvents: on })} />
        </Group>
        {(widgetPeople || widgetEvents) && (
          <Group footer={s.hideNamesOnLockNote}>
            <SwitchRow label={s.hideNamesOnLock} value={hideNamesOnLock} onChange={(on) => update({ hideNamesOnLock: on })} />
          </Group>
        )}
      </PageScroll>
      <Stack.Screen options={{ title: s.widgets }} />
    </>
  );
}
