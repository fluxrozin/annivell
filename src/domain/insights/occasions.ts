import {
  addDays, compareDates, diffDays, knownBirthDate, nextBirthday, type BirthDate, type CivilDate, type LeapDayPolicy,
} from '../date/index.ts';
import { longevityDates } from '../people/index.ts';

/** 人物の記念画像にするお祝い */
export type Occasion = Readonly<{ key: string; date: CivilDate }> & (
  /** 生年がわからなければ age は undefined */
  | Readonly<{ kind: 'birthday'; age: number | undefined }>
  | Readonly<{ kind: 'days'; days: number }>
  | Readonly<{ kind: 'longevity'; name: string; age: number }>
);

const DAY_STEP = 10_000;
/** 過ぎたばかりのお祝いも、この日数までは選べる */
const RECENT_DAYS = 30;

/** 過ぎたばかりのものと、次に来る、誕生日、10,000日ごと、長寿のお祝い。早い順。 */
export function personOccasions(
  birth: BirthDate, today: CivilDate, { policy, longevity }: Readonly<{ policy: LeapDayPolicy; longevity: boolean }>,
): readonly Occasion[] {
  const born = knownBirthDate(birth, today);
  let recent = addDays(today, -RECENT_DAYS);
  // 生まれた日そのものは、誕生日に数えない。
  if (born && compareDates(recent, born) <= 0) recent = compareDates(born, today) < 0 ? addDays(born, 1) : today;
  const found = new Map<string, Occasion>();
  const add = (occasion: Occasion) => found.set(occasion.key, occasion);
  for (const from of [recent, today]) {
    const { date, turningAge } = nextBirthday(birth, from, policy);
    if (turningAge !== 0) add({ kind: 'birthday', key: `birthday-${date.year}`, date, age: turningAge });
    if (!born) continue;
    const days = Math.max(1, Math.ceil(diffDays(born, from) / DAY_STEP)) * DAY_STEP;
    add({ kind: 'days', key: `days-${days}`, days, date: addDays(born, days) });
    const next = longevity ? longevityDates(born, policy).find((l) => compareDates(l.date, from) >= 0) : undefined;
    if (next) add({ kind: 'longevity', key: `longevity-${next.age}`, ...next });
  }
  return [...found.values()].sort((a, b) => compareDates(a.date, b.date));
}
