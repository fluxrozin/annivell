import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { anniversariesOf } from '../domain/anniversaries/index.ts';
import { personTimeline, type TimelineItem } from '../domain/insights/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import type { Strings } from '../i18n/strings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { occurrencesText } from '../ui/anniversaryText.ts';
import { daysUntilText } from '../ui/format.ts';
import { Message } from '../ui/Message.tsx';
import { Group, ValueRow } from '../ui/Rows.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';

/** 1人の誕生、節目、記念日を、1本に並べた画面。 */
export function TimelineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { anniversary: pathname } = useTabPaths();
  const { today } = useContacts();
  const { everyone } = usePeople();
  const { growthPeople } = useMarkedPeople();
  const { anniversaries } = useAnniversaries();
  const { settings: { leapDayPolicy: policy, showLongevity }, i18n } = useSettings();
  const { s, japaneseCustoms } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  const person = everyone.find((p) => p.id === id);
  if (!person) return <Message title={s.personMissing} body={s.personMissingBody} />;

  const events = anniversaries.status === 'ready' ? anniversariesOf(anniversaries.events, id) : [];
  const items = personTimeline(person.birth, events, today, {
    policy, longevity: japaneseCustoms && showLongevity, growth: japaneseCustoms && growthPeople.has(id),
  });
  const row = (item: TimelineItem) => {
    const { key, date, daysUntil, age } = item;
    const event = 'event' in item ? item.event : undefined;
    return (
      <ValueRow
        key={key}
        label={titleOf(item, s)}
        value={i18n.fullDate(date)}
        note={[daysUntil >= 0 && daysUntilText(daysUntil, s), item.kind !== 'born' && age !== undefined && s.turnedAge(age)].filter(Boolean).join(' · ') || undefined}
        highlighted={!event?.memorial && daysUntil >= 0 && daysUntil <= SOON_DAYS}
        {...(event ? { onPress: () => router.push({ pathname, params: { id: event.id } }) } : {})}
      />
    );
  };
  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(24) }]}
      >
        <Group title={s.past}>{items.filter(({ daysUntil }) => daysUntil < 0).map(row)}</Group>
        <Group title={s.futureDates}>{items.filter(({ daysUntil }) => daysUntil >= 0).map(row)}</Group>
      </ScrollView>
      <Stack.Screen options={{ title: s.timeline }} />
    </>
  );
}

function titleOf(item: TimelineItem, s: Strings): string {
  switch (item.kind) {
    case 'born': return s.born;
    case 'birthday': return s.nextBirthday;
    case 'days': return s.daysFromBirth(item.days);
    case 'longevity': return item.name;
    case 'growth': {
      const { kind, age } = item.milestone;
      return kind === 'shichigosan' && age !== undefined ? s.growthAge(s.growthNames[kind], age) : s.growthNames[kind];
    }
    case 'eventStart': return item.event.title;
    case 'eventEnd': return s.eventEnded(item.event.title);
    case 'eventTarget': return [item.event.title, occurrencesText(item.occurrences, item.event, s)].filter(Boolean).join(' · ');
  }
}

const styles = StyleSheet.create({ content: { padding: 16 } });
