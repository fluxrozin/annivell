import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import {
  elapsedSections, filterAnniversaries, tagsOf, upcomingSections, type Anniversary, type AnniversaryFilter,
} from '../domain/anniversaries/index.ts';
import type { NextTarget } from '../domain/date/index.ts';
import { compareByName, type NamedContact, type SortOrder } from '../domain/people/index.ts';
import { DATE_RANGES, SOON_DAYS } from '../domain/range.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useActionMenu } from '../ui/ActionMenu.tsx';
import { headline, occurrencesText } from '../ui/anniversaryText.ts';
import { AnniversaryThumbnail } from '../ui/AnniversaryThumbnail.tsx';
import { Button } from '../ui/Button.tsx';
import { confirmDeleteAnniversary } from '../ui/confirmDelete.ts';
import { daysUntilText, personName } from '../ui/format.ts';
import { ListRow } from '../ui/ListRow.tsx';
import { MenuButton } from '../ui/MenuButton.tsx';
import { Message } from '../ui/Message.tsx';
import { Segments } from '../ui/Rows.tsx';
import { SearchBar } from '../ui/SearchBar.tsx';
import { SectionedList, type Section } from '../ui/SectionedList.tsx';
import { SelectionBar, SelectionToolbars } from '../ui/SelectionBar.tsx';
import { useSelection } from '../ui/useSelection.ts';
import { useTextScale } from '../ui/useTextScale.ts';

type Item = Readonly<{ event: Anniversary; next?: NextTarget }>;

const NO_EVENTS: readonly Anniversary[] = [];
const NO_PEOPLE: readonly NamedContact[] = [];

export function AnniversariesScreen() {
  const router = useRouter();
  const showMenu = useActionMenu();
  const { anniversaries, retry, save, saveAll, remove } = useAnniversaries();
  const { contacts, today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { anniversaryView: view, elapsedOrder, upcomingOrder, upcomingRange, leapDayPolicy } = settings;
  const [query, setQuery] = useState('');
  const { avatar } = useTextScale();
  const events = anniversaries.status === 'ready' ? anniversaries.events : NO_EVENTS;
  const [chosen, setFilter] = useState<AnniversaryFilter>({});
  const tags = useMemo(() => tagsOf(events), [events]);
  const everyone = contacts.status === 'ready' ? contacts.everyone : NO_PEOPLE;
  const people = useMemo(() => {
    const linked = new Set(events.map((e) => e.personId));
    return everyone.filter((p) => linked.has(p.id)).sort(compareByName);
  }, [events, everyone]);
  // 選んでいたタグや人物がなくなったら、その条件だけを外す。
  const favorite = chosen.favorite === true;
  const tag = tags.find((t) => t === chosen.tag);
  const personId = people.find((p) => p.id === chosen.personId)?.id;
  const filtering = favorite || tag !== undefined || personId !== undefined;
  const shown = useMemo(() => filterAnniversaries(events, { favorite, tag, personId }), [events, favorite, tag, personId]);

  const sections = useMemo((): Section<Item>[] => {
    if (view === 'upcoming') {
      return upcomingSections(shown, today, { range: upcomingRange, order: upcomingOrder, query, leapDayPolicy })
        .map(({ key, month, data }) => ({ key, title: i18n.yearMonth(month), data }));
    }
    const { elapsed, future } = elapsedSections(shown, today, { order: elapsedOrder, query });
    return [{ key: 'elapsed', title: '', data: elapsed }, { key: 'future', title: s.futureDates, data: future }]
      .filter((section) => section.data.length > 0)
      .map((section) => ({ ...section, data: section.data.map((event) => ({ event })) }));
  }, [view, shown, today, elapsedOrder, upcomingRange, upcomingOrder, query, leapDayPolicy, i18n, s]);

  const existing = useMemo(() => events.map((e) => e.id), [events]);
  const visible = useMemo(() => sections.flatMap(({ data }) => data.map(({ event }) => event.id)), [sections]);
  const selection = useSelection(existing, visible);
  const { active: selecting, selected } = selection;

  // 写真を使っていない、または設定で隠していれば、題名の幅を広く取る。
  const anyPhoto = settings.showContactPhotos && events.some((event) => event.photo !== '');
  const add = () => router.push('/anniversaries/edit');
  const change = (event: Anniversary, part: Partial<Anniversary>) => {
    if (!save({ ...event, ...part }, event.id)) Alert.alert(s.saveFailed);
  };
  const removeEvent = (event: Anniversary) => { if (!remove(event.id)) Alert.alert(s.deleteFailed); };
  const openMenu = (event: Anniversary) => showMenu(event.title, [
    { label: event.favorite ? s.removeFavorite : s.addFavorite, onSelect: () => change(event, { favorite: !event.favorite }) },
    { label: s.edit, onSelect: () => router.push({ pathname: '/anniversaries/edit', params: { id: event.id } }) },
    ...(settings.notifyAnniversaries
      ? [{ label: event.notify ? s.turnOffNotice : s.turnOnNotice, onSelect: () => change(event, { notify: !event.notify }) }] : []),
    { label: s.deleteAnniversary, destructive: true, onSelect: () => confirmDeleteAnniversary(s, () => removeEvent(event)) },
  ]);
  const changeSelected = (part: Partial<Anniversary>) => {
    if (saveAll(events.filter((e) => selected.has(e.id)).map((e) => ({ ...e, ...part })))) selection.finish();
    else Alert.alert(s.saveFailed);
  };
  const removeSelected = () => {
    if (remove([...selected])) selection.finish();
    else Alert.alert(s.deleteFailed);
  };
  const title = <Stack.Screen options={{ title: selecting ? s.anniversariesSelected(selected.size) : s.anniversaries }} />;

  if (anniversaries.status === 'error') {
    return <><Message title={s.anniversariesErrorTitle}><Button title={s.retry} onPress={retry} /></Message>{title}</>;
  }
  const footer = anniversaries.unreadableCount > 0 ? s.unreadableAnniversaries(anniversaries.unreadableCount) : undefined;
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

  const order = view === 'elapsed' ? elapsedOrder : upcomingOrder;
  const orders: readonly (readonly [SortOrder, string])[] = view === 'elapsed'
    ? [['desc', s.oldestDate], ['asc', s.newestDate]]
    : [['asc', s.soonestFirst], ['desc', s.latestFirst]];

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
            highlighted={next !== undefined && next.daysUntil <= SOON_DAYS}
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
      <SelectionToolbars selection={selection} available={visible.length > 0}>
        <Stack.Toolbar.View>
          <MenuButton
            label={s.listOptions}
            filtering={filtering}
            sections={[
              {
                title: s.filter,
                options: [
                  { key: 'all', label: s.showAll, selected: !filtering, onSelect: () => setFilter({}) },
                  { key: 'favorite', label: s.favorite, selected: favorite, onSelect: () => setFilter({ favorite: !favorite, tag, personId }) },
                ],
              },
              // タグと人物は1つずつ選べ、もう一度選ぶと外れる。
              ...(tags.length > 0 ? [{
                title: s.tags,
                options: tags.map((t) => ({
                  key: t, label: t, selected: t === tag, onSelect: () => setFilter({ favorite, tag: t === tag ? undefined : t, personId }),
                })),
              }] : []),
              ...(people.length > 0 ? [{
                title: s.person,
                options: people.map((p) => ({
                  key: p.id, label: personName(p, settings.preferNickname, s), selected: p.id === personId,
                  onSelect: () => setFilter({ favorite, tag, personId: p.id === personId ? undefined : p.id }),
                })),
              }] : []),
              ...(view === 'upcoming' ? [{
                title: s.period,
                options: DATE_RANGES.map((range) => ({
                  key: range,
                  label: range === 'year' ? s.allUpcoming : s.range[range],
                  selected: range === upcomingRange,
                  onSelect: () => update({ upcomingRange: range }),
                })),
              }] : []),
              {
                title: s.sortOrder,
                options: orders.map(([key, label]) => ({
                  key,
                  label,
                  selected: key === order,
                  onSelect: () => update(view === 'elapsed' ? { elapsedOrder: key } : { upcomingOrder: key }),
                })),
              },
            ]}
          />
        </Stack.Toolbar.View>
        <Stack.Toolbar.Button icon="plus" accessibilityLabel={s.add} onPress={add} />
      </SelectionToolbars>
      {selecting && (
        <SelectionBar
          disabled={selected.size === 0}
          actions={[
            {
              label: s.delete, description: s.deleteAnniversary, destructive: true,
              onPress: () => confirmDeleteAnniversary(s, removeSelected, undefined, selected.size),
            },
            { label: s.favorite, description: s.addFavorite, onPress: () => changeSelected({ favorite: true }) },
            ...(settings.notifyAnniversaries
              ? [{ label: s.mute, description: s.turnOffNotice, onPress: () => changeSelected({ notify: false }) }] : []),
          ]}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({ header: { paddingHorizontal: 16, paddingVertical: 12 } });
