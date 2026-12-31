import { Stack, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople, useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { birthdaySections } from '../domain/people/index.ts';
import { DATE_RANGES, SOON_DAYS } from '../domain/range.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { daysUntilText, personName } from '../ui/format.ts';
import { MenuButton } from '../ui/MenuButton.tsx';
import { PeopleList } from '../ui/PeopleList.tsx';
import { PeopleSelectionBar } from '../ui/PeopleSelectionBar.tsx';
import { PersonRow } from '../ui/PersonRow.tsx';
import { SearchBar } from '../ui/SearchBar.tsx';
import { SelectionToolbars } from '../ui/SelectionBar.tsx';
import { useListTabs } from '../ui/useListTabs.tsx';
import { usePersonMenu } from '../ui/usePersonMenu.ts';
import { useSelection } from '../ui/useSelection.ts';

export function BirthdaysScreen() {
  const router = useRouter();
  const { contacts, today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { birthdayRange: range, birthdayOrder: order, leapDayPolicy } = settings;
  const [query, setQuery] = useState('');
  const { favoritePeople, setPersonHidden } = useMarkedPeople();
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const { listed } = useListedPeople();
  const { inList, tabs } = useListTabs(listed);
  const ready = contacts.status === 'ready';
  const shown = useMemo(
    () => (favoritesOnly ? inList.filter((p) => favoritePeople.has(p.id)) : inList),
    [inList, favoritesOnly, favoritePeople],
  );

  const sections = useMemo(
    () => birthdaySections(shown, today, { range, order, query, leapDayPolicy })
      .map((section) => ({ key: section.key, title: i18n.yearMonth(section.month), data: section.data })),
    [shown, today, range, order, query, leapDayPolicy, i18n],
  );
  const existing = useMemo(() => listed.map((p) => p.id), [listed]);
  const visible = useMemo(() => sections.flatMap(({ data }) => data.map(({ person }) => person.id)), [sections]);
  const selection = useSelection(existing, visible);
  const { active: selecting, selected } = selection;
  const openMenu = usePersonMenu();
  const hide = useCallback((id: string) => setPersonHidden(id, true), [setPersonHidden]);
  const open = useCallback((id: string) => router.push({ pathname: '/person/[id]', params: { id } }), [router]);

  return (
    <>
      <PeopleList
        sections={sections}
        header={tabs}
        selecting={selecting}
        renderItem={({ person, next }) => (
          <PersonRow
            person={person}
            name={personName(person, settings.preferNickname, s)}
            detail={i18n.monthDayWeekday(next.date)}
            value={daysUntilText(next.daysUntil, s)}
            note={next.turningAge === undefined ? undefined : s.turning(next.turningAge)}
            highlighted={next.daysUntil <= SOON_DAYS}
            showPhoto={settings.showContactPhotos}
            favorite={favoritePeople.has(person.id)}
            selected={selecting ? selected.has(person.id) : undefined}
            onPress={selecting ? selection.toggle : open}
            onMenu={openMenu}
            onHide={hide}
          />
        )}
      />
      <Stack.Screen options={{ title: selecting ? s.peopleSelected(selected.size) : s.birthdays }} />
      {ready && <SearchBar placeholder={s.searchPlaceholder} onChange={setQuery} />}
      {ready && (
        <SelectionToolbars selection={selection} available={visible.length > 0}>
          <Stack.Toolbar.View>
            <MenuButton
              label={s.listOptions}
              filtering={favoritesOnly}
              sections={[
                {
                  title: s.filter,
                  options: [
                    { key: 'all', label: s.showAll, selected: !favoritesOnly, onSelect: () => setFavoritesOnly(false) },
                    { key: 'favorite', label: s.favorite, selected: favoritesOnly, onSelect: () => setFavoritesOnly(true) },
                  ],
                },
                {
                  title: s.period,
                  options: DATE_RANGES.map((r) => (
                    { key: r, label: s.range[r], selected: r === range, onSelect: () => update({ birthdayRange: r }) })),
                },
                {
                  title: s.sortOrder,
                  options: [
                    { key: 'asc', label: s.soonestFirst, selected: order === 'asc', onSelect: () => update({ birthdayOrder: 'asc' }) },
                    { key: 'desc', label: s.latestFirst, selected: order === 'desc', onSelect: () => update({ birthdayOrder: 'desc' }) },
                  ],
                },
              ]}
            />
          </Stack.Toolbar.View>
        </SelectionToolbars>
      )}
      {selecting && <PeopleSelectionBar selection={selection} />}
    </>
  );
}
