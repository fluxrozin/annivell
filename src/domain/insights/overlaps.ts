import type { Anniversary } from '../anniversaries/index.ts';
import {
  addDays, compareDates, dateInYear, diffDays, knownBirthDate, toEpochDay, type CivilDate, type LeapDayPolicy,
} from '../date/index.ts';
import type { Person } from '../people/index.ts';

export type OverlapItem =
  | Readonly<{ kind: 'birthday'; person: Person; age: number | undefined }>
  | Readonly<{ kind: 'personDays'; person: Person; days: number }>
  | Readonly<{ kind: 'eventYear'; event: Anniversary; years: number }>
  | Readonly<{ kind: 'eventDays'; event: Anniversary; days: number }>;
export type Overlap = Readonly<{ date: CivilDate; daysUntil: number; items: readonly OverlapItem[] }>;

const YEARS = 5;
const STEP = 1000;
const GREAT = 10_000;

const isDays = (item: OverlapItem): item is Extract<OverlapItem, { days: number }> => item.kind === 'personDays' || item.kind === 'eventDays';
const peopleOf = (item: OverlapItem): readonly string[] => ('person' in item ? [item.person.id] : item.event.personIds);
const subjectOf = (item: OverlapItem): string => ('person' in item ? item.person.id : item.event.id);

/**
 * これから5年の、節目が重なる珍しい日。人が多いほど偶然の重なりも増えるので、次のどちらかだけにする。
 * - 同じ人（その人の記念日を含む）の、1,000日ごとの節目と、誕生日や周年などが重なる日
 * - 10,000日ごとの節目と、ほかの何かが重なる日
 * お祝いではない日（命日など）と、終わった記念日は含めない。
 */
export function rareOverlaps(
  people: readonly Person[], events: readonly Anniversary[], today: CivilDate, policy: LeapDayPolicy,
): readonly Overlap[] {
  const last = addDays(today, 365 * YEARS + 1);
  const days = new Map<number, { date: CivilDate; items: OverlapItem[] }>();
  const add = (date: CivilDate, item: OverlapItem) => {
    if (compareDates(date, today) < 0 || compareDates(date, last) > 0) return;
    const key = toEpochDay(date);
    const day = days.get(key) ?? { date, items: [] };
    day.items.push(item);
    days.set(key, day);
  };
  const years = Array.from({ length: YEARS + 1 }, (_, i) => today.year + i);
  /** start から STEP 日ごとの節目のうち、期間に入るもの */
  const steps = (start: CivilDate, offset: number) => {
    const reached = diffDays(start, today) + offset;
    const found: { days: number; date: CivilDate }[] = [];
    for (let count = Math.max(1, Math.ceil(reached / STEP)) * STEP; count - reached <= 365 * YEARS + 1; count += STEP) {
      found.push({ days: count, date: addDays(start, count - offset) });
    }
    return found;
  };
  for (const person of people) {
    const { month, day } = person.birth;
    const born = knownBirthDate(person.birth, today);
    for (const year of years) add(dateInYear(year, month, day, policy), { kind: 'birthday', person, age: born && year - born.year });
    if (born) for (const step of steps(born, 0)) add(step.date, { kind: 'personDays', person, days: step.days });
  }
  for (const event of events) {
    if (event.memorial || compareDates(event.date, today) > 0) continue;
    const addEvent = (date: CivilDate, item: OverlapItem) => { if (!event.endDate || compareDates(date, event.endDate) <= 0) add(date, item); };
    for (const year of years) {
      if (year > event.date.year) addEvent(dateInYear(year, event.date.month, event.date.day, policy), { kind: 'eventYear', event, years: year - event.date.year });
    }
    for (const step of steps(event.date, event.countStartMode === 'oneBased' ? 1 : 0)) addEvent(step.date, { kind: 'eventDays', event, days: step.days });
  }
  return [...days.values()].flatMap(({ date, items }) => {
    const rare = items.filter((item) => isDays(item) && items.some((other) => other !== item && (
      item.days % GREAT === 0 || (peopleOf(item).some((id) => peopleOf(other).includes(id)) || subjectOf(item) === subjectOf(other)))));
    if (rare.length === 0) return [];
    const great = rare.some((item) => isDays(item) && item.days % GREAT === 0);
    // 同じ人の重なりだけなら、関係のない人の誕生日は並べない。
    const shown = great ? items : items.filter((item) => rare.some((r) =>
      r === item || subjectOf(r) === subjectOf(item) || peopleOf(r).some((id) => peopleOf(item).includes(id))));
    return [{ date, daysUntil: diffDays(today, date), items: shown }];
  }).sort((a, b) => a.daysUntil - b.daysUntil);
}
