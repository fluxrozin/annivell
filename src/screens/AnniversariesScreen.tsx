import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { elapsedSections, upcomingSections, type Anniversary } from '../domain/anniversaries/index.ts';
import type { NextTarget } from '../domain/date/index.ts';
import type { SortOrder } from '../domain/people/index.ts';
import { DATE_RANGES, SOON_DAYS } from '../domain/range.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { headline, occurrencesText } from '../ui/anniversaryText.ts';
import { AnniversaryThumbnail } from '../ui/AnniversaryThumbnail.tsx';
import { Button } from '../ui/Button.tsx';
import { daysUntilText } from '../ui/format.ts';
import { ListRow } from '../ui/ListRow.tsx';
import { Message } from '../ui/Message.tsx';
import { Segments } from '../ui/Rows.tsx';
import { SearchBar } from '../ui/SearchBar.tsx';
import { SectionedList, type Section } from '../ui/SectionedList.tsx';
import { useTextScale } from '../ui/useTextScale.ts';

type Item = Readonly<{ event: Anniversary; next?: NextTarget }>;

const NO_EVENTS: readonly Anniversary[] = [];

export function AnniversariesScreen() {
  const router = useRouter();
  const { anniversaries, retry } = useAnniversaries();
  const { today } = useContacts();
  const { settings, update, i18n } = useSettings();
  const { s } = i18n;
  const { anniversaryView: view, elapsedOrder, upcomingOrder, upcomingRange, leapDayPolicy } = settings;
  const [query, setQuery] = useState('');
  const { avatar } = useTextScale();
  const events = anniversaries.status === 'ready' ? anniversaries.events : NO_EVENTS;

  const sections = useMemo((): Section<Item>[] => {
    if (view === 'upcoming') {
      return upcomingSections(events, today, { range: upcomingRange, order: upcomingOrder, query, leapDayPolicy })
        .map(({ key, month, data }) => ({ key, title: i18n.yearMonth(month), data }));
    }
    const { elapsed, future } = elapsedSections(events, today, { order: elapsedOrder, query });
    return [{ key: 'elapsed', title: '', data: elapsed }, { key: 'future', title: s.futureDates, data: future }]
      .filter((section) => section.data.length > 0)
      .map((section) => ({ ...section, data: section.data.map((event) => ({ event })) }));
  }, [view, events, today, elapsedOrder, upcomingRange, upcomingOrder, query, leapDayPolicy, i18n, s]);

  // 写真を使っていない、または設定で隠していれば、題名の幅を広く取る。
  const anyPhoto = settings.showContactPhotos && events.some((event) => event.photo !== '');
  const add = () => router.push('/anniversaries/edit');
  const title = <Stack.Screen options={{ title: s.anniversaries }} />;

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
            detail={next ? i18n.monthDayWeekday(next.date) : i18n.fullDate(event.date)}
            value={next ? daysUntilText(next.daysUntil, s) : headline(event, today, leapDayPolicy, s)}
            note={next && occurrencesText(next.occurrences, event, s)}
            highlighted={next !== undefined && next.daysUntil <= SOON_DAYS}
            onPress={() => router.push({ pathname: '/anniversaries/[id]', params: { id: event.id } })}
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
        empty={query.trim() === '' && view === 'upcoming'
          ? { title: s.noUpcomingTitle, body: s.noUpcomingBody }
          : { title: s.noResultsTitle, body: s.noResultsBody }}
        footer={footer}
      />
      {title}
      <SearchBar placeholder={s.searchAnniversaries} onChange={setQuery} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="line.3.horizontal.decrease" accessibilityLabel={s.listOptions}>
          {view === 'upcoming' && (
            <Stack.Toolbar.Menu inline title={s.period}>
              {DATE_RANGES.map((range) => (
                <Stack.Toolbar.MenuAction key={range} isOn={range === upcomingRange} onPress={() => update({ upcomingRange: range })}>
                  {range === 'year' ? s.allUpcoming : s.range[range]}
                </Stack.Toolbar.MenuAction>
              ))}
            </Stack.Toolbar.Menu>
          )}
          <Stack.Toolbar.Menu inline title={s.sortOrder}>
            {orders.map(([key, label]) => (
              <Stack.Toolbar.MenuAction
                key={key}
                isOn={key === order}
                onPress={() => update(view === 'elapsed' ? { elapsedOrder: key } : { upcomingOrder: key })}
              >
                {label}
              </Stack.Toolbar.MenuAction>
            ))}
          </Stack.Toolbar.Menu>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Button icon="plus" accessibilityLabel={s.add} onPress={add} />
      </Stack.Toolbar>
    </>
  );
}

const styles = StyleSheet.create({ header: { paddingHorizontal: 16, paddingVertical: 12 } });
