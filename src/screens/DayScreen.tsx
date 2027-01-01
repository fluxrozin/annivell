import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { countOf, type Anniversary } from '../domain/anniversaries/index.ts';
import { compareDates, moonOf, moonSymbol, seasonOf } from '../domain/date/index.ts';
import { ageOn, aroundDay, type AroundItem } from '../domain/insights/index.ts';
import { compareByName, type Person } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { countText, occurrencesText } from '../ui/anniversaryText.ts';
import { DateRow } from '../ui/DateRow.tsx';
import { personName } from '../ui/format.ts';
import { ListRow } from '../ui/ListRow.tsx';
import { Group, ValueRow } from '../ui/Rows.tsx';
import { SectionedList, type Section } from '../ui/SectionedList.tsx';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useTextScale } from '../ui/useTextScale.ts';

type Item =
  | Readonly<{ kind: 'around'; item: AroundItem }>
  | Readonly<{ kind: 'person'; person: Person; age: number }>
  | Readonly<{ kind: 'event'; event: Anniversary }>;

const NO_EVENTS: readonly Anniversary[] = [];

/** 選んだ日の年齢、経過日数、月と季節、前後の節目。アプリの「今日」と通知は変えない。 */
export function DayScreen() {
  const router = useRouter();
  const paths = useTabPaths();
  const { today } = useContacts();
  const { listed } = useListedPeople();
  const { anniversaries } = useAnniversaries();
  const { settings: { leapDayPolicy, preferNickname }, i18n } = useSettings();
  const { s } = i18n;
  const { space } = useTextScale();
  const [day, setDay] = useState(today);
  const events = anniversaries.status === 'ready' ? anniversaries.events : NO_EVENTS;

  const moon = useMemo(() => moonOf(day), [day]);
  const sections = useMemo((): Section<Item>[] => {
    const people = listed.flatMap((person): Extract<Item, { kind: 'person' }>[] => {
      const age = ageOn(person.birth, day, leapDayPolicy);
      return typeof age === 'number' ? [{ kind: 'person', person, age }] : [];
    }).sort((a, b) => b.age - a.age || compareByName(a.person, b.person));
    const started = events.filter((e) => compareDates(e.date, day) <= 0).sort((a, b) => compareDates(a.date, b.date));
    return [
      { key: 'around', title: s.aroundThatDay, data: aroundDay(listed, events, day, leapDayPolicy).map((item): Item => ({ kind: 'around', item })) },
      { key: 'events', title: s.elapsedThatDay, data: started.map((event): Item => ({ kind: 'event', event })) },
      { key: 'people', title: s.agesThatDay, data: people },
    ].filter(({ data }) => data.length > 0);
  }, [listed, events, day, leapDayPolicy, s]);
  const unknown = listed.filter(({ birth }) => birth.year === undefined).length;

  const openPerson = (id: string) => router.push({ pathname: paths.person, params: { id } });
  const openEvent = (id: string) => router.push({ pathname: paths.anniversary, params: { id } });
  const renderAround = (item: AroundItem) => {
    const { date, offset } = item;
    const [title, detail] = item.kind === 'event'
      ? [item.event.title, occurrencesText(item.occurrences, item.event, s)]
      : [personName(item.person, preferNickname, s), item.kind === 'personDays' ? s.daysFromBirth(item.days)
        : [s.birthday, item.age !== undefined && s.turnedAge(item.age)].filter(Boolean).join(' · ')];
    return (
      <ListRow
        title={title} detail={detail} value={offset === 0 ? s.thatVeryDay : offset < 0 ? s.daysBefore(-offset) : s.daysAfter(offset)}
        note={i18n.monthDayWeekday(date)} onPress={() => (item.kind === 'event' ? openEvent(item.event.id) : openPerson(item.person.id))}
      />
    );
  };

  return (
    <>
      <SectionedList
        sections={sections}
        keyOf={(entry) => {
          if (entry.kind === 'person') return `person-${entry.person.id}`;
          if (entry.kind === 'event') return `event-${entry.event.id}`;
          const { item } = entry;
          return `${item.offset}-${item.kind}-${item.kind === 'event' ? item.event.id : item.person.id}`;
        }}
        renderItem={(entry) => {
          switch (entry.kind) {
            case 'around': return renderAround(entry.item);
            case 'person':
              return <ListRow title={personName(entry.person, preferNickname, s)} value={s.ageThen(entry.age)} onPress={() => openPerson(entry.person.id)} />;
            case 'event':
              return (
                <ListRow
                  title={entry.event.title} detail={i18n.fullDate(entry.event.date)}
                  value={countText(countOf(entry.event, day, leapDayPolicy), s)} onPress={() => openEvent(entry.event.id)}
                />
              );
          }
        }}
        header={(
          <View style={[styles.header, { gap: space(20) }]}>
            <Group><DateRow label={s.date} value={day} onChange={setDay} /></Group>
            <Group>
              <ValueRow label={s.weekday} value={i18n.weekday(day)} note={i18n.japaneseYearMonth?.(day)} />
              {i18n.japaneseCustoms && <ValueRow label={s.season} value={seasonOf(day).term} note={seasonOf(day).phase} />}
              <ValueRow label={s.moon} value={s.moonPhases[moon.phase]} symbol={moonSymbol(moon.phase)} note={s.moonAge(moon.age)} />
            </Group>
          </View>
        )}
        empty={{ title: s.noResultsTitle, body: s.discoverDayNote }}
        footer={unknown > 0 ? s.yearUnknownOmitted(unknown) : undefined}
      />
      <Stack.Screen options={{ title: s.discoverDay }} />
    </>
  );
}

const styles = StyleSheet.create({ header: { padding: 16 } });
