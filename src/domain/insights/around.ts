import type { Anniversary } from '../anniversaries/index.ts';
import {
  addDays, compareDates, knownBirthDate, nextBirthday, nextOccurrences, type CivilDate, type LeapDayPolicy, type Occurrence,
} from '../date/index.ts';
import { compareByName, nextDayMilestone, type Person } from '../people/index.ts';

/** 選んだ日の前後に含める日数 */
export const AROUND_DAYS = 3;

export type AroundItem = Readonly<{ date: CivilDate; /** 選んだ日からの日数。前なら負 */ offset: number }> & (
  | Readonly<{ kind: 'birthday'; person: Person; age: number | undefined }>
  | Readonly<{ kind: 'personDays'; person: Person; days: number }>
  | Readonly<{ kind: 'event'; event: Anniversary; occurrences: readonly Occurrence[] }>
);

/** 選んだ日とその前後の、誕生日、生まれてからの日数の節目、記念日の節目。早い順。 */
export function aroundDay(
  people: readonly Person[], events: readonly Anniversary[], day: CivilDate, policy: LeapDayPolicy,
): readonly AroundItem[] {
  const found: AroundItem[] = [];
  const sorted = [...people].sort(compareByName);
  for (let offset = -AROUND_DAYS; offset <= AROUND_DAYS; offset += 1) {
    const date = addDays(day, offset);
    for (const person of sorted) {
      const born = knownBirthDate(person.birth, date);
      // その時点でまだ生まれていない人は、生年がわかる限り含めない。
      if (!born && person.birth.year !== undefined) continue;
      if (nextBirthday(person.birth, date, policy).daysUntil === 0) {
        found.push({ kind: 'birthday', person, age: born && date.year - born.year, date, offset });
      }
      const milestone = born && nextDayMilestone(born, date);
      if (milestone?.daysUntil === 0) found.push({ kind: 'personDays', person, days: milestone.days, date, offset });
    }
    for (const event of events) {
      if (compareDates(event.date, date) > 0) continue;
      const occurrences = nextOccurrences(event, date, policy).filter((o) => o.daysUntil === 0);
      if (occurrences.length > 0) found.push({ kind: 'event', event, occurrences, date, offset });
    }
  }
  return found;
}
