import { Stack, useRouter } from 'expo-router';
import { useMemo } from 'react';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import type { Anniversary } from '../domain/anniversaries/index.ts';
import { rareOverlaps, type OverlapItem } from '../domain/insights/index.ts';
import type { Strings } from '../i18n/strings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { daysUntilText, personName } from '../ui/format.ts';
import { ListRow } from '../ui/ListRow.tsx';
import { SectionedList } from '../ui/SectionedList.tsx';
import { useTabPaths } from '../ui/useTabPaths.ts';

const NO_EVENTS: readonly Anniversary[] = [];

/** これから5年の、節目が重なる珍しい日。 */
export function OverlapsScreen() {
  const router = useRouter();
  const paths = useTabPaths();
  const { today } = useContacts();
  const { listed } = useListedPeople();
  const { anniversaries } = useAnniversaries();
  const { settings: { leapDayPolicy, preferNickname }, i18n } = useSettings();
  const { s } = i18n;
  const events = anniversaries.status === 'ready' ? anniversaries.events : NO_EVENTS;
  const sections = useMemo(() => rareOverlaps(listed, events, today, leapDayPolicy).map(({ date, daysUntil, items }) => ({
    key: String(daysUntil), title: `${i18n.fullDate(date)} · ${daysUntilText(daysUntil, s)}`, data: items.map((item) => ({ item, key: `${daysUntil}-${item.kind}-${'person' in item ? item.person.id : item.event.id}` })),
  })), [listed, events, today, leapDayPolicy, i18n, s]);
  return (
    <>
      <SectionedList
        sections={sections}
        keyOf={({ key }) => key}
        renderItem={({ item }) => (
          <ListRow
            title={'person' in item ? personName(item.person, preferNickname, s) : item.event.title}
            detail={detailOf(item, s)}
            onPress={() => ('person' in item
              ? router.push({ pathname: paths.person, params: { id: item.person.id } })
              : router.push({ pathname: paths.anniversary, params: { id: item.event.id } }))}
          />
        )}
        empty={{ title: s.noOverlaps, body: s.noOverlapsBody }}
      />
      <Stack.Screen options={{ title: s.overlaps }} />
    </>
  );
}

function detailOf(item: OverlapItem, s: Strings): string {
  switch (item.kind) {
    case 'birthday': return [s.birthday, item.age !== undefined && s.turnedAge(item.age)].filter(Boolean).join(' · ');
    case 'personDays': return s.daysFromBirth(item.days);
    case 'eventYear': return s.yearAnniversary(item.years);
    case 'eventDays': return item.event.countStartMode === 'oneBased' ? s.dayOrdinal(item.days) : s.days(item.days);
  }
}
