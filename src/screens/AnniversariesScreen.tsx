import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import { elapsedSections, upcomingSections, type Anniversary, type PeopleNames } from '../domain/anniversaries/index.ts';
import type { NextTarget } from '../domain/date/index.ts';
import { SOON_DAYS } from '../domain/range.ts';
import { notifiesEvents } from '../settings/settings.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useActionMenu } from '../ui/ActionMenu.tsx';
import { headline, occurrencesText } from '../ui/anniversaryText.ts';
import { AnniversaryThumbnail } from '../ui/AnniversaryThumbnail.tsx';
import { Button } from '../ui/Button.tsx';
import { confirmDeleteAnniversary } from '../ui/confirmDelete.ts';
import { daysUntilText } from '../ui/format.ts';
import { ListRow } from '../ui/ListRow.tsx';
import { Message } from '../ui/Message.tsx';
import { Segments } from '../ui/Rows.tsx';
import { SearchBar } from '../ui/SearchBar.tsx';
import { SectionedList, type Section } from '../ui/SectionedList.tsx';
import { SelectionToolbars } from '../ui/SelectionBar.tsx';
import { useSelection } from '../ui/useSelection.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { AnniversaryListMenu } from './anniversaries/AnniversaryListMenu.tsx';
import { AnniversarySelectionBar } from './anniversaries/AnniversarySelectionBar.tsx';
import { useAnniversaryFilter } from './anniversaries/useAnniversaryFilter.ts';

type Item = Readonly<{ event: Anniversary; next?: NextTarget }>;

const NO_EVENTS: readonly Anniversary[] = [];

export function AnniversariesScreen() {
  const router = useRouter();
  const showMenu = useActionMenu();
  const { anniversaries, retry, save, remove } = useAnniversaries();
  const { today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { anniversaryView: view, elapsedOrder, upcomingOrder, upcomingRange, leapDayPolicy } = settings;
  const [query, setQuery] = useState('');
  const { avatar } = useTextScale();
  const events = anniversaries.status === 'ready' ? anniversaries.events : NO_EVENTS;
  const { everyone } = usePeople();
  const names = useMemo((): PeopleNames => new Map(everyone.map((p) => [p.id, [p.name, p.phoneticName, p.nickname, p.organization]])), [everyone]);
  const filter = useAnniversaryFilter(events);
  const { shown, filtering } = filter;

  const sections = useMemo((): Section<Item>[] => {
    if (view === 'upcoming') {
      return upcomingSections(shown, today, { range: upcomingRange, order: upcomingOrder, query, names, leapDayPolicy })
        .map(({ key, month, data }) => ({ key, title: i18n.yearMonth(month), data }));
    }
    const { elapsed, future } = elapsedSections(shown, today, { order: elapsedOrder, query, names });
    return [{ key: 'elapsed', title: '', data: elapsed }, { key: 'future', title: s.futureDates, data: future }]
      .filter((section) => section.data.length > 0)
      .map((section) => ({ ...section, data: section.data.map((event) => ({ event })) }));
  }, [view, shown, today, elapsedOrder, upcomingRange, upcomingOrder, query, names, leapDayPolicy, i18n, s]);

  const existing = useMemo(() => events.map((e) => e.id), [events]);
  const visible = useMemo(() => sections.flatMap(({ data }) => data.map(({ event }) => event.id)), [sections]);
  const selection = useSelection(existing, visible, anniversaries.status === 'ready');
  const { active: selecting, selected } = selection;

  // 写真を使っていない、または設定で隠していれば、題名の幅を広く取る。
  const anyPhoto = settings.showContactPhotos && events.some((event) => event.photo !== '');
  const add = () => router.push('/anniversaries/edit');
  const change = (event: Anniversary, part: Partial<Anniversary>) => {
    if (!save({ ...event, ...part }, event.id)) Alert.alert(s.saveFailed);
  };
  const removeEvent = (event: Anniversary) => { if (!remove(event.id)) Alert.alert(s.deleteFailed); };
  const handOver = (ids: readonly string[]) => router.push({ pathname: '/anniversaries/export', params: { ids: ids.join(',') } });
  const openMenu = (event: Anniversary) => showMenu(event.title, [
    { label: event.favorite ? s.removeFavorite : s.addFavorite, onSelect: () => change(event, { favorite: !event.favorite }) },
    { label: s.edit, onSelect: () => router.push({ pathname: '/anniversaries/edit', params: { id: event.id } }) },
    ...(notifiesEvents(settings)
      ? [{ label: event.notify ? s.turnOffNotice : s.turnOnNotice, onSelect: () => change(event, { notify: !event.notify }) }] : []),
    { label: s.handOver, onSelect: () => handOver([event.id]) },
    { label: s.deleteAnniversary, destructive: true, onSelect: () => confirmDeleteAnniversary(s, () => removeEvent(event)) },
  ]);
  const title = <Stack.Screen options={{ title: selecting ? s.anniversariesSelected(selected.size) : s.anniversaries }} />;

  if (anniversaries.status === 'error') {
    return <><Message title={s.anniversariesErrorTitle}><Button title={s.retry} onPress={retry} /></Message>{title}</>;
  }
  const footer = anniversaries.unreadable.length > 0 ? s.unreadableAnniversaries(anniversaries.unreadable.length) : undefined;
  if (events.length === 0) {
    return (
      <>
        <Message title={s.noAnniversariesTitle} body={[s.noAnniversariesBody, footer].filter(Boolean).join('\n\n')}>
          <Button title={s.add} onPress={add} />
        </Message>
        {title}
      </>
    );
  }

  return (
    <>
      <SectionedList
        sections={sections}
        keyOf={({ event }) => event.id}
        renderItem={({ event, next }) => (
          <ListRow
            leading={anyPhoto && <AnniversaryThumbnail event={event} size={avatar(44)} />}
            title={event.title}
            favorite={event.favorite}
            detail={next ? i18n.monthDayWeekday(next.date) : i18n.fullDate(event.date)}
            value={next ? daysUntilText(next.daysUntil, s) : headline(event, today, leapDayPolicy, s)}
            note={next && occurrencesText(next.occurrences, event, s)}
            highlighted={!event.memorial && next !== undefined && next.daysUntil <= SOON_DAYS}
            selected={selecting ? selected.has(event.id) : undefined}
            onPress={() => (selecting ? selection.toggle(event.id) : router.push({ pathname: '/anniversaries/[id]', params: { id: event.id } }))}
            onMenu={() => openMenu(event)}
            swipe={{
              label: s.delete, destructive: true,
              confirm: (answer) => confirmDeleteAnniversary(s, () => answer(true), () => answer(false)),
              onPress: () => removeEvent(event),
            }}
          />
        )}
        header={(
          <View style={styles.header}>
            <Segments
              options={[['elapsed', s.elapsedView], ['upcoming', s.upcomingView]]}
              value={view}
              onChange={(anniversaryView) => update({ anniversaryView })}
            />
          </View>
        )}
        empty={query.trim() === '' && !filtering && view === 'upcoming'
          ? { title: s.noUpcomingTitle, body: s.noUpcomingBody }
          : { title: s.noResultsTitle, body: s.noResultsBody }}
        footer={footer}
        selecting={selecting}
      />
      {title}
      <SearchBar placeholder={s.searchAnniversaries} onChange={setQuery} />
      <SelectionToolbars
        selection={selection}
        available={visible.length > 0}
        addButton={<Stack.Toolbar.Button icon="plus" accessibilityLabel={s.add} onPress={add} />}
      >
        <Stack.Toolbar.View>
          <AnniversaryListMenu filter={filter} />
        </Stack.Toolbar.View>
      </SelectionToolbars>
      {selecting && <AnniversarySelectionBar events={events} selection={selection} onHandOver={handOver} />}
    </>
  );
}

const styles = StyleSheet.create({ header: { paddingHorizontal: 16, paddingVertical: 12 } });
