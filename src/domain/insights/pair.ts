import {
  addDays, compareDates, currentAge, dateInYear, diffDays, splitSpan, type BirthDate, type CivilDate, type LeapDayPolicy,
} from '../date/index.ts';
import { birthYearOf } from '../people/index.ts';

export type AgeGap = Readonly<{
  /** other が base より先に生まれたか。同じ日なら undefined */
  older: boolean | undefined;
  years: number;
  months: number;
  /** 後に生まれた人の誕生の日の、先に生まれた人の満年齢 */
  ageThen: number;
}>;

const bornOf = ({ year, month, day }: BirthDate): CivilDate | undefined => (year === undefined ? undefined : { year, month, day });

/** 学年の差。other が上なら正、下なら負、同じ学年なら0。どちらかの生年がわからなければ undefined。 */
export function gradeGap(base: BirthDate, other: BirthDate): number | undefined {
  const [a, b] = [bornOf(base), bornOf(other)];
  return a && b && birthYearOf(a, 'school') - birthYearOf(b, 'school');
}

/** 2人の年の差。どちらかの生年がわからなければ undefined。 */
export function ageGap(base: BirthDate, other: BirthDate, policy: LeapDayPolicy): AgeGap | undefined {
  const [a, b] = [bornOf(base), bornOf(other)];
  if (!a || !b) return undefined;
  const order = compareDates(b, a);
  const [first, second] = order < 0 ? [b, a] : [a, b];
  const { years, months } = splitSpan(first, second, { years: true, months: true, weeks: false }, policy);
  return { older: order === 0 ? undefined : order < 0, years, months, ageThen: currentAge(first, second, policy) ?? 0 };
}

type Upcoming = Readonly<{ amount: number; date: CivilDate; daysUntil: number }>;

export type PairMilestones = Readonly<{
  /** 満年齢の合計が次に10の倍数になる日 */
  ageSum: Upcoming | undefined;
  /** 生まれてからの日数の合計が次に10,000の倍数に届く日 */
  daySum: Upcoming | undefined;
  /** 先に生まれた人の日数が、もう1人のちょうど2倍になる日。過ぎた日の daysUntil は負。満年齢では1日に決まらないので日数で数える */
  double: Readonly<{ date: CivilDate; daysUntil: number }> | undefined;
  /** 2人の誕生日の間が短い方の、真ん中の日 */
  middle: Readonly<{ date: CivilDate; daysUntil: number }> | undefined;
}>;

const AGE_STEP = 10;
const DAY_STEP = 10_000;

export function pairMilestones(a: BirthDate, b: BirthDate, today: CivilDate, policy: LeapDayPolicy): PairMilestones {
  const [bornA, bornB] = [bornOf(a), bornOf(b)];
  const known = bornA && bornB && compareDates(bornA, today) <= 0 && compareDates(bornB, today) <= 0;
  return {
    ageSum: known ? nextAgeSum(bornA, bornB, today, policy) : undefined,
    daySum: known ? nextDaySum(bornA, bornB, today) : undefined,
    double: known ? doubleDay(bornA, bornB, today) : undefined,
    middle: middleDay(a, b, today, policy),
  };
}

function nextAgeSum(a: CivilDate, b: CivilDate, today: CivilDate, policy: LeapDayPolicy): Upcoming | undefined {
  const sumOn = (date: CivilDate) => currentAge(a, date, policy)! + currentAge(b, date, policy)!;
  // 合計が変わるのは誕生日だけ。誕生日が同じ2人は2ずつ増えるが、10の倍数を飛ばすことが続くなら出さない。
  for (let year = today.year; year <= today.year + AGE_STEP; year += 1) {
    const dates = [a, b].map(({ month, day }) => dateInYear(year, month, day, policy))
      .filter((date) => compareDates(date, today) >= 0).sort(compareDates);
    for (const date of dates) {
      const amount = sumOn(date);
      if (amount > 0 && amount % AGE_STEP === 0 && amount !== sumOn(addDays(date, -1))) return { amount, date, daysUntil: diffDays(today, date) };
    }
  }
  return undefined;
}

function nextDaySum(a: CivilDate, b: CivilDate, today: CivilDate): Upcoming {
  const sum = diffDays(a, today) + diffDays(b, today);
  // 合計は1日に2ずつ増える。奇数なら、ちょうどにはならず、1日分超えた日が当日になる。
  const amount = Math.max(1, Math.ceil((sum - 1) / DAY_STEP)) * DAY_STEP;
  const daysUntil = Math.max(0, Math.ceil((amount - sum) / 2));
  return { amount, date: addDays(today, daysUntil), daysUntil };
}

function doubleDay(a: CivilDate, b: CivilDate, today: CivilDate): Readonly<{ date: CivilDate; daysUntil: number }> | undefined {
  const gap = Math.abs(diffDays(a, b));
  if (gap === 0) return undefined;
  const date = addDays(compareDates(a, b) > 0 ? a : b, gap);
  return { date, daysUntil: diffDays(today, date) };
}

function middleDay(a: BirthDate, b: BirthDate, today: CivilDate, policy: LeapDayPolicy): Readonly<{ date: CivilDate; daysUntil: number }> | undefined {
  if (a.month === b.month && a.day === b.day) return undefined;
  const found = [-1, 0, 1].flatMap((offset) => {
    const year = today.year + offset;
    const [first, second] = [a, b].map(({ month, day }) => dateInYear(year, month, day, policy)).sort(compareDates) as [CivilDate, CivilDate];
    const again = [a, b].map(({ month, day }) => dateInYear(year + 1, month, day, policy)).sort(compareDates)[0]!;
    const [inside, across] = [diffDays(first, second), diffDays(second, again)];
    return [inside <= across ? addDays(first, Math.floor(inside / 2)) : addDays(second, Math.floor(across / 2))];
  }).filter((date) => compareDates(date, today) >= 0).sort(compareDates)[0];
  return found && { date: found, daysUntil: diffDays(today, found) };
}
