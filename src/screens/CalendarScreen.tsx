import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAnniversaries } from '../anniversaries/AnniversariesProvider.tsx';
import { useContacts } from '../contacts/ContactsProvider.tsx';
import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import type { Anniversary } from '../domain/anniversaries/index.ts';
import { calendarItems, comingUp, yearCounts, yearRange } from '../domain/calendar/index.ts';
import { addMonths, compareDates, daysInMonth, type CivilDate } from '../domain/date/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { CalendarRow } from '../ui/CalendarRow.tsx';
import { MonthGrid } from '../ui/MonthGrid.tsx';
import { Group, NavigationRow, Segments } from '../ui/Rows.tsx';
import { SectionedList } from '../ui/SectionedList.tsx';
import { useTheme } from '../ui/theme.ts';
import { useTextScale } from '../ui/useTextScale.ts';
import { YearOverview } from '../ui/YearOverview.tsx';

const VIEWS = ['month', 'year', 'upcoming'] as const;
type CalendarView = (typeof VIEWS)[number];

const NO_EVENTS: readonly Anniversary[] = [];
/** 記念日の日付選択と同じ範囲 */
const [FIRST_YEAR, LAST_YEAR] = [1600, 2999];

/** 誕生日と記念日を合わせて、月、1年、近日で見る。最初は月で、通知からは近日を開くので、表示は経路に持つ。 */
export function CalendarScreen() {
  const router = useRouter();
  const { view: requested } = useLocalSearchParams<{ view?: string }>();
  const view: CalendarView = VIEWS.find((v) => v === requested) ?? 'month';
  const { contacts, today } = useContacts();
  const { listed } = useListedPeople();
  const { anniversaries } = useAnniversaries();
  const { settings: { leapDayPolicy }, i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  /** 選んでいる日。まだ選んでいなければ今日 */
  const [chosen, setDay] = useState<CivilDate>();
  const day = chosen ?? today;
  const events = anniversaries.status === 'ready' ? anniversaries.events : NO_EVENTS;

  const sections = useMemo(() => (view !== 'upcoming' ? [] : comingUp(listed, events, today, leapDayPolicy)
    .map(({ period, items }) => ({ key: period, title: period === 'today' ? s.today : s.range[period], data: items }))),
  [view, listed, events, today, leapDayPolicy, s]);
  const { year, month } = day;
  const monthItems = useMemo(() => (view !== 'month' ? [] : calendarItems(
    listed, events, { year, month, day: 1 }, { year, month, day: daysInMonth(year, month) }, leapDayPolicy,
  )), [view, listed, events, year, month, leapDayPolicy]);
  const counts = useMemo(() => (view !== 'year' ? undefined : yearCounts(calendarItems(listed, events, ...yearRange(year), leapDayPolicy), year)),
    [view, listed, events, year, leapDayPolicy]);

  const show = (next: CalendarView) => router.setParams({ view: next });
  const move = (months: number) => {
    const first = addMonths({ year, month, day: 1 }, months, leapDayPolicy);
    // 今月に戻ったら、今日を選ぶ。
    setDay(first.year === today.year && first.month === today.month ? undefined : first);
  };
  const segments = (
    <Segments options={[['month', s.monthView], ['year', s.yearView], ['upcoming', s.upcomingView]]} value={view} onChange={show} />
  );
  const title = <Stack.Screen options={{ title: s.calendar }} />;
  const note = [
    contacts.status !== 'ready' && contacts.status !== 'loading' && s.contactsNotShown,
    anniversaries.status === 'error' && s.anniversariesErrorTitle,
  ].filter(Boolean).join('\n') || undefined;

  if (view === 'upcoming') {
    return (
      <>
        <SectionedList
          sections={sections}
          keyOf={({ key }) => key}
          renderItem={(item) => <CalendarRow item={item} today={today} />}
          header={<View style={styles.header}>{segments}</View>}
          empty={{ title: s.nothingSoon, body: s.nothingSoonBody }}
          footer={note}
        />
        {title}
      </>
    );
  }

  const unit = view === 'month' ? 1 : 12;
  const atToday = year === today.year && (view === 'year' || month === today.month);
  const pager = (
    <View style={styles.pager}>
      <PagerButton label="‹" name={view === 'month' ? s.previousMonth : s.previousYear} disabled={year - (unit === 12 || month === 1 ? 1 : 0) < FIRST_YEAR} onPress={() => move(-unit)} />
      <Pressable accessibilityRole="button" accessibilityHint={atToday ? undefined : s.backToToday} disabled={atToday} onPress={() => setDay(undefined)} style={styles.current}>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{view === 'month' ? i18n.yearMonth(day) : i18n.year(year)}</Text>
        {!atToday && <Text style={[styles.back, { color: theme.accent }]}>{s.backToToday}</Text>}
      </Pressable>
      <PagerButton label="›" name={view === 'month' ? s.nextMonth : s.nextYear} disabled={year + (unit === 12 || month === 12 ? 1 : 0) > LAST_YEAR} onPress={() => move(unit)} />
    </View>
  );
  const dayItems = monthItems.filter(({ date }) => compareDates(date, day) === 0);

  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={[styles.content, { gap: space(16) }]}
      >
        {segments}
        {pager}
        {view === 'month' && (
          <>
            <MonthGrid selected={day} today={today} items={monthItems} onSelect={setDay} />
            <Text accessibilityRole="header" style={[styles.dayTitle, { color: theme.secondary }]}>{i18n.fullDate(day)}</Text>
            {dayItems.length > 0
              ? <View style={styles.items}>{dayItems.map((item) => <CalendarRow key={item.key} item={item} today={today} />)}</View>
              : <Text style={[styles.none, { color: theme.secondary }]}>{s.nothingThatDay}</Text>}
          </>
        )}
        {counts && (
          <>
            <YearOverview year={year} counts={counts} today={today} />
            <Group title={s.byMonth}>
              {counts.days.map((days, index) => {
                const target = { year, month: index + 1, day: 1 };
                return (
                  <NavigationRow
                    key={index} label={i18n.yearMonth(target)} value={s.entryCount(days.reduce((sum, count) => sum + count, 0))}
                    onPress={() => {
                      setDay(year === today.year && index + 1 === today.month ? undefined : target);
                      show('month');
                    }}
                  />
                );
              })}
            </Group>
          </>
        )}
        {note !== undefined && <Text style={[styles.none, { color: theme.secondary }]}>{note}</Text>}
      </ScrollView>
      {title}
    </>
  );
}

function PagerButton({ label, name, disabled, onPress }: { label: string; name: string; disabled: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.arrow, pressed && { backgroundColor: theme.separator }]}
    >
      <Text allowFontScaling={false} style={[styles.arrowText, { color: disabled ? theme.placeholder : theme.accent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingVertical: 12 },
  content: { padding: 16 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  current: { flex: 1, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  back: { fontSize: 14 },
  arrow: { width: 48, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 32, lineHeight: 36 },
  dayTitle: { fontSize: 15, fontWeight: '600', paddingHorizontal: 16 },
  items: { borderRadius: 14, overflow: 'hidden' },
  none: { fontSize: 15, lineHeight: 22, paddingHorizontal: 16 },
});
