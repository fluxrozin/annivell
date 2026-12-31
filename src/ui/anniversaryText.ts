import { countOf, lastDay, type Anniversary, type Count } from '../domain/anniversaries/index.ts';
import { compareDates, diffDays, type CivilDate, type LeapDayPolicy, type Occurrence, type SpanUnits } from '../domain/date/index.ts';
import type { I18n } from '../i18n/i18n.ts';
import type { Strings } from '../i18n/strings.ts';
import { daysUntilText } from './format.ts';

export function countText(count: Count, s: Strings): string {
  switch (count.kind) {
    case 'until': return daysUntilText(count.days, s);
    case 'elapsed': return s.days(count.days);
    case 'ordinal': return s.dayOrdinal(count.day);
    case 'span': {
      // 「10年0か月19日」の0は省く。すべて0なら「0日」。
      const parts: [number, (value: number) => string][] =
        [[count.years, s.years], [count.months, s.months], [count.weeks, s.weeks], [count.days, s.days]];
      return s.joinUnits(parts.filter(([value]) => value > 0).map(([value, text]) => text(value))) || s.days(0);
    }
  }
}

/** 一覧や詳細に大きく出す日数。当日は「0日」ではなく「今日」。 */
export function headline(event: Anniversary, today: CivilDate, policy: LeapDayPolicy, s: Strings): string {
  if (compareDates(event.date, today) === 0) return s.today;
  return countText(countOf(event, today, policy), s);
}

/** 選んだ言葉を日数の前に付ける。「出会って 4,058日」。これから来る日と当日には付けない。 */
export function labeledHeadline(event: Anniversary, today: CivilDate, policy: LeapDayPolicy, s: Strings): string {
  const count = headline(event, today, policy, s);
  return event.countLabel !== '' && compareDates(event.date, today) < 0 ? `${event.countLabel} ${count}` : count;
}

/** 「2015年11月20日 (金) – 2026年12月30日 (水)」。これから来る日と当日は、その日付だけ。 */
export function periodText(event: Anniversary, today: CivilDate, i18n: I18n): string {
  const start = i18n.fullDate(event.date);
  const end = lastDay(event.endDate, today);
  return compareDates(event.date, end) < 0 ? `${start} – ${i18n.fullDate(end)}` : start;
}

/** 写真に重ねる文 */
export function captionOf(event: Anniversary, today: CivilDate, policy: LeapDayPolicy, i18n: I18n) {
  return { title: event.title, count: labeledHeadline(event, today, policy, i18n.s), period: periodText(event, today, i18n) };
}

/** 「10年19日」を数字と単位に分け、数字だけを大きく出せるようにする。単位の前後には細い空白を入れる。 */
export function splitNumbers(count: string): readonly Readonly<{ text: string; isNumber: boolean }>[] {
  const parts = count.split(/([\d,]*\d)/).filter((text) => text !== '');
  return parts.map((text, i) => {
    const isNumber = /\d/.test(text);
    if (isNumber || parts.length === 1) return { text, isNumber };
    const before = i > 0 && !text.startsWith(' ') ? '\u2009' : '';
    const after = i < parts.length - 1 && !text.endsWith(' ') ? '\u2009' : '';
    return { text: before + text + after, isNumber };
  });
}

const NO_UNITS: SpanUnits = { years: false, months: false, weeks: false };
const CONVERSIONS = {
  days: NO_UNITS,
  weeksDays: { ...NO_UNITS, weeks: true },
  monthsDays: { ...NO_UNITS, months: true },
  yearsMonthsDays: { ...NO_UNITS, years: true, months: true },
} as const satisfies Record<string, SpanUnits>;
export type Conversion = keyof typeof CONVERSIONS;

/** 大きく出した日数を、ほかの単位でも示す。大きい表示や日数と同じ表記になるものは省く。 */
export function conversions(
  event: Anniversary, today: CivilDate, policy: LeapDayPolicy, s: Strings,
): readonly (readonly [Conversion, string])[] {
  if (compareDates(event.date, today) > 0) return [];
  const shown = headline(event, today, policy, s);
  const days = s.days(diffDays(event.date, lastDay(event.endDate, today)));
  return (Object.keys(CONVERSIONS) as Conversion[])
    .map((key) => [key, countText(countOf({ ...event, units: CONVERSIONS[key] }, today, policy), s)] as const)
    .filter(([key, text]) => text !== shown && (key === 'days' || text !== days));
}

/** 「11周年」「4,000日」「4,000日目」。起算日・対象日そのものには名前がない。 */
export function occurrenceText(
  occurrence: Occurrence, { countStartMode, memorial }: Pick<Anniversary, 'countStartMode' | 'memorial'>, s: Strings,
): string | undefined {
  switch (occurrence.kind) {
    case 'eventDate': return undefined;
    case 'recurrence':
      if (occurrence.unit === 'month') return s.monthAnniversary(occurrence.amount);
      return memorial ? s.years(occurrence.amount) : s.yearAnniversary(occurrence.amount);
    case 'milestone': return countStartMode === 'oneBased' ? s.dayOrdinal(occurrence.amount) : s.days(occurrence.amount);
  }
}

/** 同じ日に重なった節目を1つの文にする。 */
export function occurrencesText(
  occurrences: readonly Occurrence[], event: Pick<Anniversary, 'countStartMode' | 'memorial'>, s: Strings,
): string | undefined {
  const names = [...new Set(occurrences.map((o) => occurrenceText(o, event, s)).filter((t) => t !== undefined))];
  return names.length === 0 ? undefined : names.join(' · ');
}
