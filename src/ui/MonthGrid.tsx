import { useCalendars } from 'expo-localization';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { monthWeeks, type CalendarItem } from '../domain/calendar/index.ts';
import { compareDates, type CivilDate } from '../domain/date/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { useTheme } from './theme.ts';
import { useTextScale } from './useTextScale.ts';

/** 日曜日の日付。曜日の名前を書式化するために使う */
const SUNDAY = 4;

/** 1か月の表。誕生日と記念日のある日に点を付け、押した日を選ぶ。 */
export function MonthGrid({ selected, today, items, onSelect }: Readonly<{
  /** この日の月を出す */
  selected: CivilDate;
  today: CivilDate;
  items: readonly CalendarItem[];
  onSelect: (date: CivilDate) => void;
}>) {
  const { i18n } = useSettings();
  const { s } = i18n;
  const theme = useTheme();
  const { space } = useTextScale();
  // expo-localization は日曜日を1とする。
  const firstWeekday = ((useCalendars()[0]?.firstWeekday ?? 1) - 1) % 7;
  const { year, month } = selected;
  const weeks = useMemo(() => monthWeeks(year, month, firstWeekday), [year, month, firstWeekday]);
  const byDay = useMemo(() => {
    const days = new Map<number, { birthdays: number; events: number }>();
    for (const { kind, date } of items) {
      const count = days.get(date.day) ?? { birthdays: 0, events: 0 };
      if (kind === 'birthday') count.birthdays += 1;
      else count.events += 1;
      days.set(date.day, count);
    }
    return days;
  }, [items]);

  const cell = (day: number) => {
    const date = { year, month, day };
    const count = byDay.get(day);
    const chosen = day === selected.day;
    const isToday = compareDates(date, today) === 0;
    const color = chosen ? theme.accentText : isToday ? theme.accent : theme.text;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: chosen }}
        accessibilityLabel={[
          i18n.fullDate(date), isToday && s.today, count && count.birthdays > 0 && s.birthdayCount(count.birthdays), count && count.events > 0 && s.anniversaryCount(count.events),
        ].filter(Boolean).join(', ')}
        onPress={() => onSelect(date)}
        style={[styles.day, { minHeight: space(44) }, chosen && { backgroundColor: theme.accent }]}
      >
        <Text maxFontSizeMultiplier={1.6} style={[styles.number, (isToday || chosen) && styles.bold, { color }]}>{day}</Text>
        <View style={styles.dots}>
          {count && count.birthdays > 0 && <View style={[styles.dot, { backgroundColor: chosen ? theme.accentText : theme.accent }]} />}
          {count && count.events > 0 && <View style={[styles.dot, styles.square, { backgroundColor: chosen ? theme.accentText : theme.secondary }]} />}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.card }]}>
      <View accessibilityElementsHidden style={styles.week}>
        {Array.from({ length: 7 }, (_, i) => (
          <Text key={i} maxFontSizeMultiplier={1.4} numberOfLines={1} style={[styles.weekday, { color: theme.secondary }]}>
            {i18n.weekdayShort({ year: 1970, month: 1, day: SUNDAY + ((firstWeekday + i) % 7) })}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((day, i) => <View key={i} style={styles.cell}>{day !== undefined && cell(day)}</View>)}
        </View>
      ))}
      <View accessibilityElementsHidden style={styles.legend}>
        <View style={[styles.dot, { backgroundColor: theme.accent }]} />
        <Text style={[styles.legendText, { color: theme.secondary }]}>{s.birthday}</Text>
        <View style={[styles.dot, styles.square, { backgroundColor: theme.secondary }]} />
        <Text style={[styles.legendText, { color: theme.secondary }]}>{s.anniversary}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, padding: 8, gap: 2 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 13, paddingVertical: 4 },
  cell: { flex: 1, padding: 1 },
  day: { borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 3 },
  number: { fontSize: 17, fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  dots: { flexDirection: 'row', gap: 3, height: 6 },
  // 色だけで区別しないよう、誕生日は丸、記念日は四角にする。
  dot: { width: 6, height: 6, borderRadius: 3 },
  square: { borderRadius: 1 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8 },
  legendText: { fontSize: 13, marginRight: 8 },
});
