import { Stack, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { birthdaySections } from '../domain/people/index.ts';
import { DATE_RANGES, SOON_DAYS } from '../domain/range.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { daysUntilText, personName } from '../ui/format.ts';
import { PeopleList } from '../ui/PeopleList.tsx';
import { PersonRow } from '../ui/PersonRow.tsx';
import { SearchBar } from '../ui/SearchBar.tsx';

export function BirthdaysScreen() {
  const router = useRouter();
  const { contacts, today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { birthdayRange: range, birthdayOrder: order, leapDayPolicy } = settings;
  const [query, setQuery] = useState('');
  const people = contacts.status === 'ready' ? contacts.people : undefined;

  const sections = useMemo(
    () => birthdaySections(people ?? [], today, { range, order, query, leapDayPolicy })
      .map((section) => ({ key: section.key, title: i18n.yearMonth(section.month), data: section.data })),
    [people, today, range, order, query, leapDayPolicy, i18n],
  );
  const open = useCallback((id: string) => router.push({ pathname: '/person/[id]', params: { id } }), [router]);

  return (
    <>
      <PeopleList
        sections={sections}
        renderItem={({ person, next }) => (
          <PersonRow
            person={person}
            name={personName(person, settings.preferNickname, s)}
            detail={i18n.monthDayWeekday(next.date)}
            value={daysUntilText(next.daysUntil, s)}
            note={next.turningAge === undefined ? undefined : s.turning(next.turningAge)}
            highlighted={next.daysUntil <= SOON_DAYS}
            showPhoto={settings.showContactPhotos}
            onPress={open}
          />
        )}
      />
      <Stack.Screen options={{ title: s.birthdays }} />
      {people && <SearchBar placeholder={s.searchPlaceholder} onChange={setQuery} />}
      {people && (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Menu icon="line.3.horizontal.decrease" accessibilityLabel={s.listOptions}>
            <Stack.Toolbar.Menu inline title={s.period}>
              {DATE_RANGES.map((r) => (
                <Stack.Toolbar.MenuAction key={r} isOn={r === range} onPress={() => update({ birthdayRange: r })}>
                  {s.range[r]}
                </Stack.Toolbar.MenuAction>
              ))}
            </Stack.Toolbar.Menu>
            <Stack.Toolbar.Menu inline title={s.sortOrder}>
              <Stack.Toolbar.MenuAction isOn={order === 'asc'} onPress={() => update({ birthdayOrder: 'asc' })}>
                {s.soonestFirst}
              </Stack.Toolbar.MenuAction>
              <Stack.Toolbar.MenuAction isOn={order === 'desc'} onPress={() => update({ birthdayOrder: 'desc' })}>
                {s.latestFirst}
              </Stack.Toolbar.MenuAction>
            </Stack.Toolbar.Menu>
          </Stack.Toolbar.Menu>
        </Stack.Toolbar>
      )}
    </>
  );
}
