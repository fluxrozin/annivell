import {
  compareDates, currentAge, nextBirthday, type CivilDate, type LeapDayPolicy, type NextBirthday,
} from '../date/index.ts';
import { groupBy } from '../grouping.ts';
import { rangeDays, type DateRange } from '../range.ts';
import { compareByName, type Person, type SortOrder } from './person.ts';
import { searchPeople } from './search.ts';

export type BirthdayItem = Readonly<{ person: Person; next: NextBirthday }>;
export type BirthdaySection = Readonly<{ key: string; month: CivilDate; data: readonly BirthdayItem[] }>;

/** 次の誕生日順。次回の年・月ごとにまとめる。 */
export function birthdaySections(
  people: readonly Person[], today: CivilDate,
  options: { range: DateRange; order: SortOrder; query: string; leapDayPolicy: LeapDayPolicy },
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

export const YEAR_KINDS = ['calendar', 'school'] as const;
/** 生まれた年の区切り方。calendar は1月1日から、school は学年と同じ4月2日から翌年4月1日まで。 */
export type YearKind = (typeof YEAR_KINDS)[number];

/** 生まれた年、または年度。4月1日生まれは前の年度（早生まれ）に入る。 */
export function birthYearOf({ year, month, day }: CivilDate, kind: YearKind): number {
  return kind === 'school' && (month < 4 || (month === 4 && day === 1)) ? year - 1 : year;
}

export type BirthdateItem = Readonly<{ person: Person; age: number | undefined }>;
/** year は yearKind に応じた年か年度。undefined なら「生年不明」。 */
export type BirthdateSection = Readonly<{ key: string; year: number | undefined; data: readonly BirthdateItem[] }>;

/** 生まれ年順。並び順で切り替えるのは年だけで、同じ年（年度）の中は常に日付の早い順。生年不明は年齢順に混ぜず、並び順によらず最後にまとめる。 */
export function birthdateSections(
  people: readonly Person[], today: CivilDate,
  options: { order: SortOrder; yearKind: YearKind; query: string; decade: number | undefined; leapDayPolicy: LeapDayPolicy },
): BirthdateSection[] {
  const direction = options.order === 'asc' ? 1 : -1;
  const known: { item: BirthdateItem; year: number; date: CivilDate }[] = [];
  const unknown: BirthdateItem[] = [];
  for (const person of searchPeople(people, options.query)) {
    const { year, month, day } = person.birth;
    const item = { person, age: currentAge(person.birth, today, options.leapDayPolicy) };
    if (year === undefined) unknown.push(item);
    else {
      const date = { year, month, day };
      const birthYear = birthYearOf(date, options.yearKind);
      if (options.decade === undefined || decadeOf(birthYear) === options.decade) known.push({ item, year: birthYear, date });
    }
  }
  known.sort((a, b) =>
    direction * (a.year - b.year) || compareDates(a.date, b.date) || compareByName(a.item.person, b.item.person));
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
export function birthDecades(people: readonly Person[], yearKind: YearKind): number[] {
  const years = people.flatMap(({ birth: { year, month, day } }) =>
    year === undefined ? [] : [birthYearOf({ year, month, day }, yearKind)]);
  return [...new Set(years.map(decadeOf))].sort((a, b) => a - b);
}
