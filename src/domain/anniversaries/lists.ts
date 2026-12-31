import {
  compareDates, diffDays, nextTarget, type CivilDate, type LeapDayPolicy, type NextTarget,
} from '../date/index.ts';
import { groupBy } from '../grouping.ts';
import type { SortOrder } from '../people/index.ts';
import { rangeDays, type DateRange } from '../range.ts';
import { searchBy } from '../search.ts';
import type { Anniversary } from './anniversary.ts';
import { hasTag } from './tags.ts';

const collator = new Intl.Collator('ja', { sensitivity: 'base', numeric: true });

function compareByTitle(a: Anniversary, b: Anniversary): number {
  return collator.compare(a.title, b.title) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** 人物の ID から、検索に使う名前（氏名、ふりがな、ニックネーム）を引く表 */
export type PeopleNames = ReadonlyMap<string, readonly (string | undefined)[]>;
const NO_NAMES: PeopleNames = new Map();

const search = (events: readonly Anniversary[], query: string, names: PeopleNames = NO_NAMES) =>
  searchBy(events, query, (e) => [e.title, e.note, ...e.tags, ...e.personIds.flatMap((id) => names.get(id) ?? [])]);

/** 1人の人物に関連付けた記念日。日付の古い順。 */
export function anniversariesOf(events: readonly Anniversary[], personId: string): readonly Anniversary[] {
  return events.filter((e) => e.personIds.includes(personId))
    .sort((a, b) => compareDates(a.date, b.date) || compareByTitle(a, b));
}

/** 省いた条件では絞り込まない。複数あれば、すべてに合うものだけを残す。 */
export type AnniversaryFilter = Readonly<{ favorite?: boolean; tag?: string | undefined; personId?: string | undefined }>;

export function filterAnniversaries(events: readonly Anniversary[], { favorite = false, tag, personId }: AnniversaryFilter): readonly Anniversary[] {
  return events.filter((e) =>
    (!favorite || e.favorite) && (tag === undefined || hasTag(e.tags, tag)) && (personId === undefined || e.personIds.includes(personId)));
}

export type ElapsedSections = Readonly<{ elapsed: readonly Anniversary[]; future: readonly Anniversary[] }>;

/**
 * 経過日数の一覧。asc は日数の少ない順、desc は多い順。
 * まだ来ていない日は経過日数がないので分け、並び順によらず近い順にする。
 */
export function elapsedSections(
  events: readonly Anniversary[], today: CivilDate, options: { order: SortOrder; query: string; names?: PeopleNames },
): ElapsedSections {
  const direction = options.order === 'asc' ? -1 : 1;
  const found = search(events, options.query, options.names);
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
  options: { range: DateRange; order: SortOrder; query: string; names?: PeopleNames; leapDayPolicy: LeapDayPolicy },
): UpcomingSection[] {
  const direction = options.order === 'asc' ? 1 : -1;
  const maxDays = rangeDays(options.range, today, options.leapDayPolicy);
  const items = search(events, options.query, options.names)
    .flatMap((event): UpcomingItem[] => {
      const next = nextTarget(event, today, options.leapDayPolicy);
      return next && next.daysUntil <= maxDays ? [{ event, next }] : [];
    })
    .sort((a, b) => direction * (a.next.daysUntil - b.next.daysUntil) || compareByTitle(a.event, b.event));
  return groupBy(items, ({ next: { date } }) => `${date.year}-${date.month}`)
    .map(([key, data]) => ({ key, month: { ...data[0].next.date, day: 1 }, data }));
}
