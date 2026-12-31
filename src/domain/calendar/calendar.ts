import type { Anniversary } from '../anniversaries/index.ts';
import {
  addDays, compareDates, dateInYear, dayOfWeek, daysInMonth, diffDays, nextBirthday, nextTarget,
  type CivilDate, type LeapDayPolicy, type Occurrence,
} from '../date/index.ts';
import { compareByName, type Person } from '../people/index.ts';

export type CalendarItem = Readonly<{ key: string; date: CivilDate }> & (
  /** age はその日に迎える年齢。生年不明と、生まれた日そのものは undefined */
  | Readonly<{ kind: 'birthday'; person: Person; age: number | undefined }>
  /** 起算日・対象日そのものだけの日は、occurrences に eventDate だけが入る */
  | Readonly<{ kind: 'event'; event: Anniversary; occurrences: readonly Occurrence[] }>
);

/** from から to まで（両端を含む）の、誕生日と記念日の節目。日付順で、同じ日は誕生日が先。過ぎた日も調べられる。 */
export function calendarItems(
  people: readonly Person[], events: readonly Anniversary[], from: CivilDate, to: CivilDate, policy: LeapDayPolicy,
): readonly CalendarItem[] {
  const found: CalendarItem[] = [];
  for (const person of [...people].sort(compareByName)) {
    const { year, month, day } = person.birth;
    for (let date = nextBirthday(person.birth, from, policy).date; compareDates(date, to) <= 0; date = nextBirthday(person.birth, addDays(date, 1), policy).date) {
      if (year !== undefined && compareDates(date, { year, month, day }) < 0) continue;
      const age = year === undefined || date.year === year ? undefined : date.year - year;
      found.push({ kind: 'birthday', key: `person-${person.id}-${date.year}`, person, age, date });
    }
  }
  for (const event of events) {
    for (let next = nextTarget(event, from, policy); next && compareDates(next.date, to) <= 0; next = nextTarget(event, addDays(next.date, 1), policy)) {
      const { date, occurrences } = next;
      found.push({ kind: 'event', key: `event-${event.id}-${date.year}-${date.month}-${date.day}`, event, occurrences, date });
    }
  }
  // 並べ替えは順序を保つので、同じ日の中は、誕生日、記念日の順になる。
  return found.sort((a, b) => compareDates(a.date, b.date));
}

export const UPCOMING_PERIODS = ['today', 'days7', 'days30'] as const;
export type UpcomingPeriod = (typeof UPCOMING_PERIODS)[number];
const PERIOD_DAYS: Record<UpcomingPeriod, number> = { today: 0, days7: 7, days30: 30 };

/** 「10日ごと」などの節目で一覧が埋まらないよう、1つの記念日は近い順にこの回数まで */
const MAX_PER_EVENT = 3;

/** 今日から30日後までを、今日、7日以内、30日以内に分ける。何もない区切りは省く。 */
export function comingUp(
  people: readonly Person[], events: readonly Anniversary[], today: CivilDate, policy: LeapDayPolicy,
): readonly Readonly<{ period: UpcomingPeriod; items: readonly CalendarItem[] }>[] {
  const shown = new Map<string, number>();
  const items = calendarItems(people, events, today, addDays(today, PERIOD_DAYS.days30), policy).filter((item) => {
    if (item.kind !== 'event') return true;
    const count = (shown.get(item.event.id) ?? 0) + 1;
    shown.set(item.event.id, count);
    return count <= MAX_PER_EVENT;
  });
  const periodOf = (item: CalendarItem) => UPCOMING_PERIODS.find((period) => diffDays(today, item.date) <= PERIOD_DAYS[period]);
  return UPCOMING_PERIODS.map((period) => ({ period, items: items.filter((item) => periodOf(item) === period) }))
    .filter((section) => section.items.length > 0);
}

/** 1か月を週ごとに並べる。月の外は undefined。firstWeekday は週の始まりの曜日で、0が日曜日。 */
export function monthWeeks(year: number, month: number, firstWeekday: number): readonly (readonly (number | undefined)[])[] {
  const blank = (dayOfWeek({ year, month, day: 1 }) - firstWeekday + 7) % 7;
  const days = daysInMonth(year, month);
  return Array.from({ length: Math.ceil((blank + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_unused, i) => {
      const day = week * 7 + i - blank + 1;
      return day >= 1 && day <= days ? day : undefined;
    }));
}

/** 円環で1か月を分ける数。1日ごとでは点が重なるので、7〜8日ずつまとめて件数を出す。 */
export const RING_SLOTS_PER_MONTH = 4;

export type YearCounts = Readonly<{
  total: number;
  /** 月ごと、日ごとの件数。[0][0] が1月1日 */
  days: readonly (readonly number[])[];
  /** 1月1日から順の、円環の区切りごとの件数 */
  slots: readonly number[];
}>;

/** 円環のどの区切りに入るか。月の長さによらず、各月を同じ数に分ける。 */
export const ringSlot = ({ year, month, day }: CivilDate): number =>
  (month - 1) * RING_SLOTS_PER_MONTH + Math.floor(((day - 1) * RING_SLOTS_PER_MONTH) / daysInMonth(year, month));

/** 1年分の件数。items は、その年のものだけを渡す。 */
export function yearCounts(items: readonly CalendarItem[], year: number): YearCounts {
  const days = Array.from({ length: 12 }, (_, month) => Array.from({ length: daysInMonth(year, month + 1) }, () => 0));
  const slots = Array.from({ length: 12 * RING_SLOTS_PER_MONTH }, () => 0);
  for (const { date } of items) {
    days[date.month - 1]![date.day - 1]! += 1;
    slots[ringSlot(date)]! += 1;
  }
  return { total: items.length, days, slots };
}

export const yearRange = (year: number): readonly [CivilDate, CivilDate] => [dateInYear(year, 1, 1, 'feb28'), dateInYear(year, 12, 31, 'feb28')];
