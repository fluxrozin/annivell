import DateTimePicker from '@react-native-community/datetimepicker';
import { Stack, useRouter } from 'expo-router';
import { Linking, ScrollView, StyleSheet } from 'react-native';

import { localToday } from '../domain/date/index.ts';
import { LEAD_DAYS, PREPARE_FROM } from '../domain/notifications/index.ts';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import { lastBackgroundRefill } from '../notifications/refill.ts';
import { anyNotice, leadDaysOf, toggleLeadDays, type LeadDaysChoice, type Settings } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useActionMenu } from '../ui/ActionMenu.tsx';
import { ControlRow, Group, LinkRow, NavigationRow, SwitchRow, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

export function NotificationSettingsScreen() {
  const router = useRouter();
  const showMenu = useActionMenu();
  const theme = useTheme();
  const { space } = useTextScale();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { permission, requestPermission, planned, failed } = useNotifications();
  const { notifyBirthdays, birthdayLeadDays, notifyAnniversaries, anniversaryLeadDays, notifyMilestones, prepareFrom, hideNamesInNotices, notifyMinutes } = settings;
  const anyOn = anyNotice(settings);
  const refilled = lastBackgroundRefill();
  const next = planned?.[0];
  const last = planned?.findLast(({ reserved }) => !reserved);

  const turn = (change: Partial<Settings>, on: boolean) => {
    update(change);
    if (on && permission !== 'granted') void requestPermission();
  };
  const leadDays = (choice: LeadDaysChoice, onChange: (choice: LeadDaysChoice) => void) => LEAD_DAYS.map((lead) => (
    <SwitchRow
      key={lead} label={s.leadDays(lead)} value={leadDaysOf(choice).includes(lead)}
      onChange={(on) => onChange(toggleLeadDays(choice, lead, on))}
    />
  ));

  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(28) }]}
      >
        {anyOn && permission !== 'granted' && permission !== 'unknown' && (
          <Group footer={s.notificationsDenied}>
            {permission === 'undetermined'
              ? <LinkRow label={s.allowNotifications} onPress={() => void requestPermission()} />
              : <LinkRow label={s.openSettings} onPress={() => void Linking.openSettings()} />}
          </Group>
        )}

        <Group footer={notifyBirthdays && birthdayLeadDays === '' ? s.leadDaysNone : undefined}>
          <SwitchRow label={s.notifyBirthdays} value={notifyBirthdays} onChange={(on) => turn({ notifyBirthdays: on }, on)} />
          {notifyBirthdays && leadDays(birthdayLeadDays, (choice) => update({ birthdayLeadDays: choice }))}
        </Group>

        <Group footer={notifyAnniversaries && anniversaryLeadDays === '' ? s.leadDaysNone : s.notifyAnniversariesNote}>
          <SwitchRow label={s.notifyAnniversaries} value={notifyAnniversaries} onChange={(on) => turn({ notifyAnniversaries: on }, on)} />
          {notifyAnniversaries && leadDays(anniversaryLeadDays, (choice) => update({ anniversaryLeadDays: choice }))}
        </Group>

        <Group footer={notifyMilestones && prepareFrom > 0 ? `${s.notifyMilestonesNote}\n${s.prepareNote}` : s.notifyMilestonesNote}>
          <SwitchRow label={s.notifyMilestones} value={notifyMilestones} onChange={(on) => turn({ notifyMilestones: on }, on)} />
          {notifyMilestones && (
            <NavigationRow
              label={s.prepareFrom} value={s.prepareFromDays(prepareFrom)}
              onPress={() => showMenu(s.prepareFrom, PREPARE_FROM.map((days) => ({ label: s.prepareFromDays(days), onSelect: () => update({ prepareFrom: days }) })))}
            />
          )}
          {notifyMilestones && <NavigationRow label={s.milestoneList} onPress={() => router.push('/settings/milestones')} />}
        </Group>

        {anyOn && (
          <Group footer={s.hideNamesNote}>
            <SwitchRow label={s.hideNames} value={hideNamesInNotices} onChange={(on) => update({ hideNamesInNotices: on })} />
          </Group>
        )}

        {anyOn && (
          <Group footer={failed ? s.notificationsFailed : s.notificationsNote}>
            <ControlRow label={s.notifyTime}>
              <DateTimePicker
                accessibilityLabel={s.notifyTime}
                mode="time"
                display="compact"
                locale={i18n.locale}
                accentColor={theme.accent}
                value={new Date(2000, 0, 1, Math.floor(notifyMinutes / 60), notifyMinutes % 60)}
                onValueChange={(_, time) => update({ notifyMinutes: time.getHours() * 60 + time.getMinutes() })}
              />
            </ControlRow>
            {permission === 'granted' && planned && (
              <ValueRow
                label={s.nextNotification}
                value={next ? i18n.fullDate(next.date) : s.noNotification}
                note={last && s.scheduledCount(planned.length, i18n.fullDate(last.date))}
              />
            )}
            {permission === 'granted' && (
              <ValueRow
                label={s.lastRefill} value={refilled ? i18n.fullDate(localToday(() => refilled)) : s.notYetRefilled}
                note={refilled?.toLocaleTimeString(i18n.locale, { hour: 'numeric', minute: '2-digit' })}
              />
            )}
          </Group>
        )}
      </ScrollView>
      <Stack.Screen options={{ title: s.notifications }} />
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 } });
