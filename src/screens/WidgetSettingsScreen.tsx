import { Stack } from 'expo-router';
import { Linking, ScrollView, StyleSheet } from 'react-native';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { Group, LinkRow, SwitchRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { retryWidgetUpdate, useWidgetUpdateStatus } from '../widget/updateStatus.ts';

/** ウィジェットに何を出すか。連絡先の名前を写すことになるので、選んだものだけを渡す。 */
export function WidgetSettingsScreen() {
  const { settings: { widgetPeople, widgetEvents, hideNamesOnLock }, update, i18n: { s } } = useSettings();
  const { failed } = useWidgetUpdateStatus();
  const theme = useTheme();
  const { space } = useTextScale();
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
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
        <Group title={s.shortcuts} footer={s.shortcutsNote}>
          <LinkRow label={s.openShortcuts} onPress={() => void Linking.openURL('shortcuts://').catch(() => {})} />
        </Group>
      </ScrollView>
      <Stack.Screen options={{ title: s.widgets }} />
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
