import { Stack, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople, useMarkedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { birthdateSections, birthDecades } from '../domain/people/index.ts';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { personName } from '../ui/format.ts';
import { MenuButton } from '../ui/MenuButton.tsx';
import { PeopleList } from '../ui/PeopleList.tsx';
import { PeopleSelectionBar } from '../ui/PeopleSelectionBar.tsx';
import { PersonRow } from '../ui/PersonRow.tsx';
import { SearchBar } from '../ui/SearchBar.tsx';
import { SelectionToolbars } from '../ui/SelectionBar.tsx';
import { useListTabs } from '../ui/useListTabs.tsx';
import { useHidePeople } from '../ui/useHidePeople.ts';
import { usePersonMenu } from '../ui/usePersonMenu.ts';
import { useTabPaths } from '../ui/useTabPaths.ts';
import { useSelection } from '../ui/useSelection.ts';

export function BirthdatesScreen() {
  const router = useRouter();
  const { contacts, today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { birthdateOrder: order, leapDayPolicy } = settings;
  // 年度は日本の区切りなので、ほかの言語では選択を残したまま暦の年でまとめる。
  const yearKind = i18n.japaneseCustoms ? settings.birthdateYearKind : 'calendar';
  const [query, setQuery] = useState('');
  const [selectedDecade, setDecade] = useState<number>();
  const { favorite: favoritePeople } = useMarkedPeople().marks;
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const { listed } = useListedPeople();
  const { inList, tabs } = useListTabs(listed);
  const paths = useTabPaths();
  const { people: known } = usePeople();
  // 連絡先を許可していなくても、アプリで追加した人がいれば一覧を出す。
  const ready = contacts.status === 'ready' || (contacts.status !== 'loading' && known.length > 0);
  const addButton = <Stack.Toolbar.Button icon="plus" accessibilityLabel={s.addPerson} onPress={() => router.push(paths.personEdit)} />;
  const shown = useMemo(
    () => (favoritesOnly ? inList.filter((p) => favoritePeople.has(p.id)) : inList),
    [inList, favoritesOnly, favoritePeople],
  );

  const decades = useMemo(() => birthDecades(listed, yearKind), [listed, yearKind]);
  // 選んでいた年代の人がいなくなったら、全期間に戻す。
  const decade = selectedDecade !== undefined && decades.includes(selectedDecade) ? selectedDecade : undefined;
  const sections = useMemo(
    () => birthdateSections(shown, today, { order, yearKind, query, decade, leapDayPolicy }).map((section) => ({
      key: section.key,
      title: section.year === undefined ? s.birthYearUnknown
        : yearKind === 'school' ? s.schoolYearTitle(section.year) : i18n.year(section.year),
      data: section.data,
    })),
    [shown, today, order, yearKind, query, decade, leapDayPolicy, i18n, s],
  );
  const existing = useMemo(() => listed.map((p) => p.id), [listed]);
  const visible = useMemo(() => sections.flatMap(({ data }) => data.map(({ person }) => person.id)), [sections]);
  const selection = useSelection(existing, visible, ready);
  const { active: selecting, selected } = selection;
  const openMenu = usePersonMenu();
  const hide = useHidePeople();
  const open = useCallback((id: string) => router.push({ pathname: '/birthdates/person/[id]', params: { id } }), [router]);

  return (
    <>
      <PeopleList
        sections={sections}
        header={tabs}
        selecting={selecting}
        renderItem={({ person, age }) => (
          <PersonRow
            person={person}
            name={personName(person, settings.preferNickname, s)}
            detail={i18n.monthDay(person.birth)}
            value={age === undefined ? s.ageUnknown : s.currentlyAged(age)}
            showPhoto={settings.showContactPhotos}
            favorite={favoritePeople.has(person.id)}
            selected={selecting ? selected.has(person.id) : undefined}
            onPress={selecting ? selection.toggle : open}
            onMenu={openMenu}
            onHide={hide}
          />
        )}
      />
      <Stack.Screen options={{ title: selecting ? s.peopleSelected(selected.size) : s.birthdates }} />
      {ready && <SearchBar placeholder={s.searchPlaceholder} onChange={setQuery} />}
      {ready && (
        <SelectionToolbars selection={selection} available={visible.length > 0}>
          <Stack.Toolbar.View>
            <MenuButton
              label={s.listOptions}
              filtering={favoritesOnly || decade !== undefined}
              sections={[
                {
                  title: s.filter,
                  options: [
                    { key: 'all', label: s.showAll, selected: !favoritesOnly, onSelect: () => setFavoritesOnly(false) },
                    { key: 'favorite', label: s.favorite, selected: favoritesOnly, onSelect: () => setFavoritesOnly(true) },
                  ],
                },
                {
                  title: s.birthDecade,
                  options: [
                    { key: 'all', label: s.allYears, selected: decade === undefined, onSelect: () => setDecade(undefined) },
                    ...decades.map((d) => (
                      { key: String(d), label: s.decade(d), selected: d === decade, onSelect: () => setDecade(d) })),
                  ],
                },
                ...(i18n.japaneseCustoms ? [{
                  title: s.yearGrouping,
                  options: [
                    { key: 'calendar', label: s.calendarYear, selected: yearKind === 'calendar', onSelect: () => update({ birthdateYearKind: 'calendar' }) },
                    { key: 'school', label: s.schoolYear, selected: yearKind === 'school', onSelect: () => update({ birthdateYearKind: 'school' }) },
                  ],
                }] : []),
                {
                  title: s.sortOrder,
                  options: [
                    { key: 'asc', label: s.oldestFirst, selected: order === 'asc', onSelect: () => update({ birthdateOrder: 'asc' }) },
                    { key: 'desc', label: s.youngestFirst, selected: order === 'desc', onSelect: () => update({ birthdateOrder: 'desc' }) },
                  ],
                },
              ]}
            />
          </Stack.Toolbar.View>
          <Stack.Toolbar.Button icon="sparkles" accessibilityLabel={s.discover} onPress={() => router.push('/birthdates/discover')} />
          {addButton}
        </SelectionToolbars>
      )}
      {!ready && <Stack.Toolbar placement="right">{addButton}</Stack.Toolbar>}
      {selecting && <PeopleSelectionBar selection={selection} />}
    </>
  );
}
