import { countOf, type Anniversary, type Count, type DisplayFormat } from '../domain/anniversaries/index.ts';
import { compareDates, diffDays, type CivilDate, type LeapDayPolicy, type Occurrence } from '../domain/date/index.ts';
import type { Strings } from '../i18n/strings.ts';
import { daysUntilText } from './format.ts';

export function countText(count: Count, s: Strings): string {
  // 「10年0か月19日」の0は省く。すべて0なら「0日」。
  const join = (...parts: [number, (value: number) => string][]) =>
    s.joinUnits(parts.filter(([value]) => value > 0).map(([value, text]) => text(value))) || s.days(0);
  switch (count.kind) {
    case 'until': return daysUntilText(count.days, s);
    case 'elapsed': return s.days(count.days);
    case 'ordinal': return s.dayOrdinal(count.day);
    case 'weeksDays': return join([count.weeks, s.weeks], [count.days, s.days]);
    case 'monthsDays': return join([count.months, s.months], [count.days, s.days]);
    case 'yearsMonthsDays': return join([count.years, s.years], [count.months, s.months], [count.days, s.days]);
    case 'years': return count.years === 0 ? s.lessThanYear : s.years(count.years);
  }
}

/** 一覧や詳細に大きく出す日数。予定日は、当日なら「今日」、過ぎたら「1日経過」。 */
export function headline(event: Anniversary, today: CivilDate, policy: LeapDayPolicy, s: Strings): string {
  const count = countOf(event, event.displayFormat, today, policy);
  const text = countText(count, s);
  if (event.countKind === 'ongoing' || count.kind === 'until') return text;
  if (compareDates(event.date, today) === 0) return s.today;
  const complete = count.kind === 'ordinal' || (count.kind === 'years' && count.years === 0); // 「3日目」「1年未満」
  return complete ? text : s.passed(text);
}

const CONVERSIONS: readonly DisplayFormat[] = ['days', 'weeksDays', 'monthsDays', 'yearsMonthsDays'];

/** 大きく出した日数を、ほかの単位でも示す。「1日」のように日数と同じ表記になるものは省く。 */
export function conversions(
  event: Anniversary, today: CivilDate, policy: LeapDayPolicy, s: Strings,
): readonly (readonly [DisplayFormat, string])[] {
  if (compareDates(event.date, today) > 0) return [];
  const days = s.days(diffDays(event.date, today));
  return CONVERSIONS
    .filter((format) => format !== event.displayFormat)
    .map((format) => [format, countText(countOf(event, format, today, policy), s)] as const)
    .filter(([format, text]) => format === 'days' || text !== days);
}

/** 「11周年」「4,000日」「4,000日目」。起算日・対象日そのものには名前がない。 */
export function occurrenceText(
  occurrence: Occurrence, { countStartMode }: Pick<Anniversary, 'countStartMode'>, s: Strings,
): string | undefined {
  switch (occurrence.kind) {
    case 'eventDate': return undefined;
    case 'recurrence': return occurrence.unit === 'year' ? s.yearAnniversary(occurrence.amount) : s.monthAnniversary(occurrence.amount);
    case 'milestone': return countStartMode === 'oneBased' ? s.dayOrdinal(occurrence.amount) : s.days(occurrence.amount);
  }
}

/** 同じ日に重なった節目を1つの文にする。 */
export function occurrencesText(
  occurrences: readonly Occurrence[], event: Pick<Anniversary, 'countStartMode'>, s: Strings,
): string | undefined {
  const names = [...new Set(occurrences.map((o) => occurrenceText(o, event, s)).filter((t) => t !== undefined))];
  return names.length === 0 ? undefined : names.join(' · ');
}
