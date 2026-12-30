import {
  addMonths, compareDates, currentAge, diffDays, nextBirthday, type CivilDate, type LeapDayPolicy, type NextBirthday,
} from '../date/index.ts';
import { compareByName, type Person, type SortOrder } from './person.ts';
import { searchPeople } from './search.ts';

/**
 * 「N日以内」は、今日（0日後）から N 日後までの両端を含む。halfYear は暦の6か月後の同じ日（なければ月末）まで。
 * year は日付で切らず、全員を1件ずつ含む。
 */
export const BIRTHDAY_RANGES = ['days7', 'days30', 'days90', 'halfYear', 'year'] as const;
export type BirthdayRange = (typeof BIRTHDAY_RANGES)[number];

function rangeDays(range: BirthdayRange, today: CivilDate, policy: LeapDayPolicy): number {
  switch (range) {
    case 'days7': return 7;
    case 'days30': return 30;
    case 'days90': return 90;
    case 'halfYear': return diffDays(today, addMonths(today, 6, policy));
    case 'year': return Infinity;
  }
}

/** 強調表示する「近い誕生日」。 */
export const SOON_DAYS = 7;

export type BirthdayItem = Readonly<{ person: Person; next: NextBirthday }>;
export type BirthdaySection = Readonly<{ key: string; month: CivilDate; data: readonly BirthdayItem[] }>;

/** 次の誕生日順。次回の年・月ごとにまとめる。 */
export function birthdaySections(
  people: readonly Person[], today: CivilDate,
  options: { range: BirthdayRange; order: SortOrder; query: string; leapDayPolicy: LeapDayPolicy },
): BirthdaySection[] {
  const direction = options.order === 'asc' ? 1 : -1;
  const maxDays = rangeDays(options.range, today, options.leapDayPolicy);
  const items = searchPeople(people, options.query)
    .map((person): BirthdayItem => ({ person, next: nextBirthday(person.birth, today, options.leapDayPolicy) }))
    .filter(({ next }) => next.daysUntil <= maxDays)
    .sort((a, b) => direction * (a.next.daysUntil - b.next.daysUntil) || compareByName(a.person, b.person));
  return groupBy(items, ({ next: { date } }) => `${date.year}-${date.month}`)
    .map(([key, data]) => ({ key, month: { ...data[0].next.date, day: 1 }, data }));
}

export type BirthdateItem = Readonly<{ person: Person; age: number | undefined }>;
/** year が undefined なら「生年不明」。 */
export type BirthdateSection = Readonly<{ key: string; year: number | undefined; data: readonly BirthdateItem[] }>;

/** 生年月日順。生年不明は年齢順に混ぜず、並び順によらず最後にまとめる。 */
export function birthdateSections(
  people: readonly Person[], today: CivilDate,
  options: { order: SortOrder; query: string; decade: number | undefined; leapDayPolicy: LeapDayPolicy },
): BirthdateSection[] {
  const direction = options.order === 'asc' ? 1 : -1;
  const known: { item: BirthdateItem; year: number; date: CivilDate }[] = [];
  const unknown: BirthdateItem[] = [];
  for (const person of searchPeople(people, options.query)) {
    const { year, month, day } = person.birth;
    const item = { person, age: currentAge(person.birth, today, options.leapDayPolicy) };
    if (year === undefined) unknown.push(item);
    else if (options.decade === undefined || decadeOf(year) === options.decade) {
      known.push({ item, year, date: { year, month, day } });
    }
  }
  known.sort((a, b) => direction * compareDates(a.date, b.date) || compareByName(a.item.person, b.item.person));
  const sections: BirthdateSection[] = groupBy(known, ({ year }) => String(year))
    .map(([key, data]) => ({ key, year: data[0].year, data: data.map(({ item }) => item) }));
  if (unknown.length > 0 && options.decade === undefined) {
    unknown.sort(({ person: a }, { person: b }) =>
      a.birth.month - b.birth.month || a.birth.day - b.birth.day || compareByName(a, b));
    sections.push({ key: 'unknown', year: undefined, data: unknown });
  }
  return sections;
}

const decadeOf = (year: number): number => Math.floor(year / 10) * 10;

/** 絞り込みの選択肢に出す年代。該当者がいる年代だけを古い順に返す。 */
export function birthDecades(people: readonly Person[]): number[] {
  const years = people.map((p) => p.birth.year).filter((y) => y !== undefined);
  return [...new Set(years.map(decadeOf))].sort((a, b) => a - b);
}

type NonEmpty<T> = [T, ...T[]];

/** 並びを保ったまま、連続する同じキーをまとめる。 */
function groupBy<T>(items: readonly T[], keyOf: (item: T) => string): [string, NonEmpty<T>][] {
  const groups: [string, NonEmpty<T>][] = [];
  for (const item of items) {
    const key = keyOf(item);
    const last = groups.at(-1);
    if (last?.[0] === key) last[1].push(item);
    else groups.push([key, [item]]);
  }
  return groups;
}
