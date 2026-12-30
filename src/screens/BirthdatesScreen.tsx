import { Stack, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { birthdateSections, birthDecades } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { personName } from '../ui/format.ts';
import { PeopleList } from '../ui/PeopleList.tsx';
import { PersonRow } from '../ui/PersonRow.tsx';
import { SearchBar } from '../ui/SearchBar.tsx';

export function BirthdatesScreen() {
  const router = useRouter();
  const { contacts, today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { birthdateOrder: order, leapDayPolicy } = settings;
  const [query, setQuery] = useState('');
  const [selectedDecade, setDecade] = useState<number>();
  const people = contacts.status === 'ready' ? contacts.people : undefined;

  const decades = useMemo(() => birthDecades(people ?? []), [people]);
  // 選んでいた年代の人がいなくなったら、全期間に戻す。
  const decade = selectedDecade !== undefined && decades.includes(selectedDecade) ? selectedDecade : undefined;
  const sections = useMemo(
    () => birthdateSections(people ?? [], today, { order, query, decade, leapDayPolicy }).map((section) => ({
      key: section.key,
      title: section.year === undefined ? s.birthYearUnknown : i18n.year(section.year),
      data: section.data,
    })),
    [people, today, order, query, decade, leapDayPolicy, i18n],
  );
  const open = useCallback((id: string) => router.push({ pathname: '/birthdates/person/[id]', params: { id } }), [router]);

  return (
    <>
      <PeopleList
        sections={sections}
        renderItem={({ person, age }) => (
          <PersonRow
            person={person}
            name={personName(person, settings.preferNickname, s)}
            detail={i18n.monthDay(person.birth)}
            value={age === undefined ? s.ageUnknown : s.currentlyAged(age)}
            showPhoto={settings.showContactPhotos}
            onPress={open}
          />
        )}
      />
      <Stack.Screen options={{ title: s.birthdates }} />
      {people && <SearchBar placeholder={s.searchPlaceholder} onChange={setQuery} />}
      {people && (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Menu icon="line.3.horizontal.decrease" accessibilityLabel={s.listOptions}>
            <Stack.Toolbar.Menu inline title={s.birthDecade}>
              <Stack.Toolbar.MenuAction isOn={decade === undefined} onPress={() => setDecade(undefined)}>
                {s.allYears}
              </Stack.Toolbar.MenuAction>
              {decades.map((d) => (
                <Stack.Toolbar.MenuAction key={d} isOn={d === decade} onPress={() => setDecade(d)}>
                  {s.decade(d)}
                </Stack.Toolbar.MenuAction>
              ))}
            </Stack.Toolbar.Menu>
            <Stack.Toolbar.Menu inline title={s.sortOrder}>
              <Stack.Toolbar.MenuAction isOn={order === 'asc'} onPress={() => update({ birthdateOrder: 'asc' })}>
                {s.oldestFirst}
              </Stack.Toolbar.MenuAction>
              <Stack.Toolbar.MenuAction isOn={order === 'desc'} onPress={() => update({ birthdateOrder: 'desc' })}>
                {s.youngestFirst}
              </Stack.Toolbar.MenuAction>
            </Stack.Toolbar.Menu>
          </Stack.Toolbar.Menu>
        </Stack.Toolbar>
      )}
    </>
  );
}
