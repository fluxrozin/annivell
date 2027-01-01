import { Stack } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { addDays, diffDays } from '../domain/date/index.ts';
import { bigMilestones, type BigMilestone } from '../domain/notifications/index.ts';
import { milestoneText } from '../notifications/content.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { daysUntilText, personName } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { Group, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';

const DAYS = 365;

/** これから1年の大きな節目 */
export function MilestonesScreen() {
  const { today } = useContacts();
  const { listed } = useListedPeople();
  const { anniversaries } = useAnniversaries();
  const { settings: { leapDayPolicy, preferNickname }, i18n } = useSettings();
  const { s, japaneseCustoms } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const events = anniversaries.status === 'ready' ? anniversaries.events : undefined;
  const milestones = useMemo(
    () => bigMilestones(listed, events ?? [], today, addDays(today, DAYS), { policy: leapDayPolicy, longevity: japaneseCustoms }),
    [listed, events, today, leapDayPolicy, japaneseCustoms],
  );
  const title = <Stack.Screen options={{ title: s.milestones }} />;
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
            <ValueRow
              key={milestone.key} label={nameOf(milestone)} value={daysUntilText(diffDays(today, milestone.date), s)}
              note={`${milestoneText(milestone, s)} · ${i18n.fullDate(milestone.date)}`}
            />
          ))}
        </Group>
      </ScrollView>
      {title}
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16 }, note: { fontSize: 14, lineHeight: 20, paddingHorizontal: 16 } });
