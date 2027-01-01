import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { usePeople } from '../contacts/PeopleProvider.tsx';
import {
  elapsedSections, filterAnniversaries, tagsOf, upcomingSections, type Anniversary, type AnniversaryFilter, type PeopleNames,
} from '../domain/anniversaries/index.ts';
import type { NextTarget } from '../domain/date/index.ts';
import { compareByName, type SortOrder } from '../domain/people/index.ts';
import { DATE_RANGES, SOON_DAYS } from '../domain/range.ts';
import { notifiesEvents } from '../settings/settings.ts';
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

/** タグや人物がこれより多ければ、右上のメニューで折りたたむ */
const MAX_OPEN_OPTIONS = 6;
/** 折りたたむと選んだものが見えなくなるので、見出しに書く。 */
const foldedTitle = (title: string, count: number, chosen: string | undefined) =>
  (count > MAX_OPEN_OPTIONS && chosen !== undefined ? `${title}: ${chosen}` : title);

const NO_EVENTS: readonly Anniversary[] = [];

export function AnniversariesScreen() {
  const router = useRouter();
  const showMenu = useActionMenu();
  const { anniversaries, retry, save, saveAll, remove } = useAnniversaries();
  const { today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { anniversaryView: view, elapsedOrder, upcomingOrder, upcomingRange, leapDayPolicy } = settings;
  const [query, setQuery] = useState('');
  const { avatar } = useTextScale();
  const events = anniversaries.status === 'ready' ? anniversaries.events : NO_EVENTS;
  const [chosen, setFilter] = useState<AnniversaryFilter>({});
  const tags = useMemo(() => tagsOf(events), [events]);
  const { everyone } = usePeople();
  const names = useMemo((): PeopleNames => new Map(everyone.map((p) => [p.id, [p.name, p.phoneticName, p.nickname, p.organization]])), [everyone]);
  const people = useMemo(() => {
    const linked = new Set(events.flatMap((e) => e.personIds));
    return everyone.filter((p) => linked.has(p.id)).sort(compareByName);
  }, [events, everyone]);
  // 選んでいたタグや人物がなくなったら、その条件だけを外す。
  const favorite = chosen.favorite === true;
  const tag = tags.find((t) => t === chosen.tag);
  const chosenPerson = people.find((p) => p.id === chosen.personId);
  const personId = chosenPerson?.id;
  const filtering = favorite || tag !== undefined || personId !== undefined;
  const shown = useMemo(() => filterAnniversaries(events, { favorite, tag, personId }), [events, favorite, tag, personId]);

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
  const chosenEvents = events.filter((e) => selected.has(e.id));
  // 選んだすべてに付いていれば、外す操作に替える。
  const allFavorite = chosenEvents.length > 0 && chosenEvents.every((e) => e.favorite);
  const allMuted = chosenEvents.length > 0 && chosenEvents.every((e) => !e.notify);
  const changeSelected = (part: Partial<Anniversary>) => {
    if (saveAll(chosenEvents.map((e) => ({ ...e, ...part })))) selection.finish();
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
      <SelectionToolbars selection={selection} available={visible.length > 0}>
        <Stack.Toolbar.View>
          <MenuButton
            label={s.listOptions}
            filtering={filtering || (view === 'upcoming' && upcomingRange !== 'year')}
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
                title: foldedTitle(s.tags, tags.length, tag),
                folded: tags.length > MAX_OPEN_OPTIONS,
                options: tags.map((t) => ({
                  key: t, label: t, selected: t === tag, onSelect: () => setFilter({ favorite, tag: t === tag ? undefined : t, personId }),
                })),
              }] : []),
              ...(people.length > 0 ? [{
                title: foldedTitle(s.person, people.length, chosenPerson && personName(chosenPerson, settings.preferNickname, s)),
                folded: people.length > MAX_OPEN_OPTIONS,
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
              onPress: () => confirmDeleteAnniversary(s, removeSelected, undefined, selected.size, selection.outOfSight),
            },
            {
              label: allFavorite ? s.unfavorite : s.favorite, description: allFavorite ? s.removeFavorite : s.addFavorite,
              onPress: () => changeSelected({ favorite: !allFavorite }),
            },
            ...(notifiesEvents(settings)
              ? [{
                label: allMuted ? s.unmute : s.mute, description: allMuted ? s.turnOnNotice : s.turnOffNotice,
                onPress: () => changeSelected({ notify: allMuted }),
              }] : []),
            { label: s.handOver, description: s.handOverTitle, onPress: () => { handOver([...selected]); selection.finish(); } },
          ]}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({ header: { paddingHorizontal: 16, paddingVertical: 12 } });
