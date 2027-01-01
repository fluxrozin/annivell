import { Stack, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { addDays, diffDays } from '../domain/date/index.ts';
import { bigMilestones, type BigMilestone } from '../domain/notifications/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import { milestoneText } from '../notifications/content.ts';
import { useNotifications } from '../notifications/NotificationsProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { Button } from '../ui/Button.tsx';
import { ContactsMessage } from '../ui/ContactsMessage.tsx';
import { daysUntilText, personName } from '../ui/format.ts';
import { ListRow } from '../ui/ListRow.tsx';
import { Message } from '../ui/Message.tsx';
import { Group } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';

const DAYS = 365;

/** これから1年の大きな節目。通知と同じく、通知をオフにした人と記念日は含めない。 */
export function MilestonesScreen() {
  const router = useRouter();
  const paths = useTabPaths();
  const { contacts, today } = useContacts();
  const { listed } = useListedPeople();
  const { mutedPeople } = useNotifications();
  const { anniversaries, retry } = useAnniversaries();
  const { settings: { leapDayPolicy, preferNickname }, i18n } = useSettings();
  const { s, japaneseCustoms } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const events = anniversaries.status === 'ready' ? anniversaries.events : undefined;
  const milestones = useMemo(
    () => bigMilestones(
      listed.filter(({ id }) => !mutedPeople.has(id)), (events ?? []).filter(({ notify }) => notify), today, addDays(today, DAYS), { policy: leapDayPolicy, longevity: japaneseCustoms },
    ),
    [listed, mutedPeople, events, today, leapDayPolicy, japaneseCustoms],
  );
  const title = <Stack.Screen options={{ title: s.milestones }} />;
  if (anniversaries.status === 'error') {
    return <><Message title={s.anniversariesErrorTitle}><Button title={s.retry} onPress={retry} /></Message>{title}</>;
  }
  if (milestones.length === 0 && (contacts.status === 'loading' || contacts.status === 'error')) {
    return <><ContactsMessage status={contacts.status} permissionTitle={s.permissionTitle} deniedBody={s.deniedBody} />{title}</>;
  }
  if (milestones.length === 0) return <><Message title={s.noMilestones} body={s.noMilestonesBody} />{title}</>;

  const nameOf = (milestone: BigMilestone) => ('person' in milestone ? personName(milestone.person, preferNickname, s) : milestone.event.title);
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(20) }]}
      >
        <Text style={[styles.note, { color: theme.secondary }]}>{s.milestonesNote}</Text>
        <Group>
          {milestones.map((milestone) => (
            <ListRow
              key={milestone.key} title={nameOf(milestone)} detail={milestoneText(milestone, s)}
              value={daysUntilText(diffDays(today, milestone.date), s)} note={i18n.fullDate(milestone.date)}
              highlighted={diffDays(today, milestone.date) <= SOON_DAYS}
              onPress={() => router.push('person' in milestone
                ? { pathname: paths.person, params: { id: milestone.person.id } }
                : { pathname: paths.anniversary, params: { id: milestone.event.id } })}
            />
          ))}
        </Group>
      </ScrollView>
      {title}
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 }, note: { fontSize: 14, lineHeight: 20, paddingHorizontal: 16 } });
