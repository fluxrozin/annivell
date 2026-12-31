import type { Anniversary } from '../anniversaries/index.ts';
import {
  addDays, compareDates, diffDays, knownBirthDate, nextBirthday, nextTarget, type BirthDate, type CivilDate, type LeapDayPolicy, type Occurrence,
} from '../date/index.ts';
import { longevityDates, nextDayMilestone } from '../people/index.ts';
import { ageOn } from './thatDay.ts';
import { growthMilestones, type GrowthMilestone } from './growth.ts';

export type TimelineEntry =
  | Readonly<{ kind: 'born' }>
  | Readonly<{ kind: 'birthday' }>
  | Readonly<{ kind: 'days'; days: number }>
  | Readonly<{ kind: 'longevity'; name: string }>
  | Readonly<{ kind: 'growth'; milestone: GrowthMilestone }>
  | Readonly<{ kind: 'eventStart' | 'eventEnd'; event: Anniversary }>
  | Readonly<{ kind: 'eventTarget'; event: Anniversary; occurrences: readonly Occurrence[] }>;

export type TimelineItem = TimelineEntry & Readonly<{ key: string; date: CivilDate; daysUntil: number; /** その日の満年齢 */ age: number | undefined }>;

/** 過ぎた日数の節目は、多すぎないよう絞る。これから来る分は次の1つだけ。 */
const PAST_DAYS = [100, 1000, 5000, 10_000, 20_000, 30_000];

/** 1人の誕生、節目、記念日を、古い順に1本に並べる。過ぎた誕生日は並べない。 */
export function personTimeline(
  birth: BirthDate | undefined, events: readonly Anniversary[], today: CivilDate,
  options: Readonly<{ policy: LeapDayPolicy; longevity: boolean; growth: boolean }>,
): readonly TimelineItem[] {
  const { policy } = options;
  const found: (TimelineEntry & { key: string; date: CivilDate })[] = [];
  const born = birth && knownBirthDate(birth, today);
  if (birth) found.push({ kind: 'birthday', key: 'birthday', date: nextBirthday(birth, today, policy).date });
  if (born) {
    found.push({ kind: 'born', key: 'born', date: born });
    const next = nextDayMilestone(born, today);
    for (const days of new Set([...PAST_DAYS.filter((d) => d < next.days), next.days])) {
      found.push({ kind: 'days', key: `days-${days}`, days, date: addDays(born, days) });
    }
    if (options.longevity) {
      const all = longevityDates(born, policy);
      const upcoming = all.find(({ date }) => compareDates(date, today) >= 0);
      for (const item of all.filter((l) => l === upcoming || compareDates(l.date, today) < 0)) {
        found.push({ kind: 'longevity', key: `longevity-${item.age}`, name: item.name, date: item.date });
      }
    }
    if (options.growth) {
      for (const milestone of growthMilestones(born, policy)) {
        // 100日は、日数の節目と重なる。
        if (milestone.kind !== 'hundredDays') found.push({ kind: 'growth', key: `${milestone.kind}-${milestone.age ?? ''}`, milestone, date: milestone.date });
      }
    }
  }
  for (const event of events) {
    found.push({ kind: 'eventStart', key: `start-${event.id}`, event, date: event.date });
    if (event.endDate) found.push({ kind: 'eventEnd', key: `end-${event.id}`, event, date: event.endDate });
    const target = nextTarget(event, today, policy);
    const occurrences = target?.occurrences.filter((o) => o.kind !== 'eventDate') ?? [];
    if (target && occurrences.length > 0) found.push({ kind: 'eventTarget', key: `target-${event.id}`, event, occurrences, date: target.date });
  }
  return found
    .map((item) => {
      const age = birth && ageOn(birth, item.date, policy);
      return { ...item, daysUntil: diffDays(today, item.date), age: age === 'unborn' ? undefined : age };
    })
    .sort((a, b) => a.daysUntil - b.daysUntil || (a.kind === 'born' ? -1 : b.kind === 'born' ? 1 : 0));
}
