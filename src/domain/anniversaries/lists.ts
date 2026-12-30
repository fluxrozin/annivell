import {
  compareDates, diffDays, nextTarget, type CivilDate, type LeapDayPolicy, type NextTarget,
} from '../date/index.ts';
import { groupBy } from '../grouping.ts';
import type { SortOrder } from '../people/index.ts';
import { rangeDays, type DateRange } from '../range.ts';
import { searchBy } from '../search.ts';
import type { Anniversary } from './anniversary.ts';

const collator = new Intl.Collator('ja', { sensitivity: 'base', numeric: true });

function compareByTitle(a: Anniversary, b: Anniversary): number {
  return collator.compare(a.title, b.title) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

const search = (events: readonly Anniversary[], query: string) => searchBy(events, query, (e) => [e.title, e.note]);

export type ElapsedSections = Readonly<{ elapsed: readonly Anniversary[]; future: readonly Anniversary[] }>;

/**
 * 経過日数の一覧。asc は日数の少ない順、desc は多い順。
 * まだ来ていない日は経過日数がないので分け、並び順によらず近い順にする。
 */
export function elapsedSections(
  events: readonly Anniversary[], today: CivilDate, options: { order: SortOrder; query: string },
): ElapsedSections {
  const direction = options.order === 'asc' ? -1 : 1;
  const found = search(events, options.query);
  return {
    elapsed: found.filter((e) => diffDays(e.date, today) >= 0)
      .sort((a, b) => direction * compareDates(a.date, b.date) || compareByTitle(a, b)),
    future: found.filter((e) => diffDays(e.date, today) < 0)
      .sort((a, b) => compareDates(a.date, b.date) || compareByTitle(a, b)),
  };
}

export type UpcomingItem = Readonly<{ event: Anniversary; next: NextTarget }>;
export type UpcomingSection = Readonly<{ key: string; month: CivilDate; data: readonly UpcomingItem[] }>;

/** 近日の一覧。記念日ごとに最も近い日を1件だけ出し、到来する年・月でまとめる。次に来る日がないものは出さない。 */
export function upcomingSections(
  events: readonly Anniversary[], today: CivilDate,
  options: { range: DateRange; order: SortOrder; query: string; leapDayPolicy: LeapDayPolicy },
): UpcomingSection[] {
  const direction = options.order === 'asc' ? 1 : -1;
  const maxDays = rangeDays(options.range, today, options.leapDayPolicy);
  const items = search(events, options.query)
    .flatMap((event): UpcomingItem[] => {
      const next = nextTarget(event, today, options.leapDayPolicy);
      return next && next.daysUntil <= maxDays ? [{ event, next }] : [];
    })
    .sort((a, b) => direction * (a.next.daysUntil - b.next.daysUntil) || compareByTitle(a.event, b.event));
  return groupBy(items, ({ next: { date } }) => `${date.year}-${date.month}`)
    .map(([key, data]) => ({ key, month: { ...data[0].next.date, day: 1 }, data }));
}
