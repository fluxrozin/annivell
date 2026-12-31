import type { Anniversary } from '../anniversaries/index.ts';
import {
  addDays, compareDates, diffDays, knownBirthDate, nextTarget, type CivilDate, type LeapDayPolicy, type Occurrence,
} from '../date/index.ts';
import { longevityDates, type Person } from '../people/index.ts';

/** 数を絞った、大きな節目。key は、準備済みの印を付けるための、変わらない名前 */
export type BigMilestone = Readonly<{ key: string; date: CivilDate }> & (
  | Readonly<{ kind: 'days'; person: Person; days: number }>
  | Readonly<{ kind: 'longevity'; person: Person; name: string }>
  | Readonly<{ kind: 'event'; event: Anniversary; occurrences: readonly Occurrence[] }>
);

const DAY_STEP = 10_000;
const isBigYear = (years: number) => years % 10 === 0 || years === 25;
const isBig = (o: Occurrence) =>
  (o.kind === 'recurrence' && o.unit === 'year' && isBigYear(o.amount)) || (o.kind === 'milestone' && o.amount % DAY_STEP === 0);

const personPrefix = (id: string) => `person:${id}:`;

/** 人物を付け替えたとき、準備済みの印の名前も変える。その人の印でなければ undefined。 */
export const movePreparedKey = (key: string, from: string, to: string): string | undefined =>
  (key.startsWith(personPrefix(from)) ? personPrefix(to) + key.slice(personPrefix(from).length) : undefined);

/**
 * from から to まで（両端を含む）の大きな節目。早い順。
 * 人は生まれて10,000日ごとと長寿のお祝い、記念日は10年ごとと25周年、10,000日ごとで、その節目を設定しているもの。命日は含めない。
 */
export function bigMilestones(
  people: readonly Person[], events: readonly Anniversary[], from: CivilDate, to: CivilDate,
  { policy, longevity }: Readonly<{ policy: LeapDayPolicy; longevity: boolean }>,
): readonly BigMilestone[] {
  const found: BigMilestone[] = [];
  for (const person of people) {
    const born = knownBirthDate(person.birth, from);
    if (!born) continue;
    for (let days = Math.max(1, Math.ceil(diffDays(born, from) / DAY_STEP)) * DAY_STEP; days <= diffDays(born, to); days += DAY_STEP) {
      found.push({ kind: 'days', key: `${personPrefix(person.id)}days-${days}`, person, days, date: addDays(born, days) });
    }
    for (const { name, age, date } of longevity ? longevityDates(born, policy) : []) {
      if (compareDates(date, from) >= 0 && compareDates(date, to) <= 0) {
        found.push({ kind: 'longevity', key: `${personPrefix(person.id)}age-${age}`, person, name, date });
      }
    }
  }
  for (const event of events) {
    if (event.memorial) continue;
    for (let next = nextTarget(event, from, policy); next && compareDates(next.date, to) <= 0; next = nextTarget(event, addDays(next.date, 1), policy)) {
      const occurrences = next.occurrences.filter(isBig);
      const [first] = occurrences;
      if (first && first.kind !== 'eventDate') {
        found.push({ kind: 'event', key: `event:${event.id}:${first.kind === 'recurrence' ? 'year' : 'days'}-${first.amount}`, event, occurrences, date: next.date });
      }
    }
  }
  return found.sort((a, b) => compareDates(a.date, b.date));
}
