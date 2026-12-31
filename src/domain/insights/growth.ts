import { addDays, compareDates, dateInYear, type CivilDate, type LeapDayPolicy } from '../date/index.ts';
import { birthYearOf } from '../people/index.ts';

export type GrowthKind = 'hundredDays' | 'shichigosan' | 'elementary' | 'juniorHigh' | 'adult';
/** age は七五三と成人で、その年に迎える満年齢 */
export type GrowthMilestone = Readonly<{ kind: GrowthKind; age?: number; date: CivilDate }>;

/** 日本の成長の節目。七五三は満年齢で数え、11月15日とする。入学は、4月2日から翌年4月1日生まれを同じ学年とし、4月1日とする。 */
export function growthMilestones(born: CivilDate, policy: LeapDayPolicy): readonly GrowthMilestone[] {
  const school = birthYearOf(born, 'school');
  const milestones: GrowthMilestone[] = [
    { kind: 'hundredDays', date: addDays(born, 100) },
    ...[3, 5, 7].map((age): GrowthMilestone => ({ kind: 'shichigosan', age, date: { year: born.year + age, month: 11, day: 15 } })),
    { kind: 'elementary', date: { year: school + 7, month: 4, day: 1 } },
    { kind: 'juniorHigh', date: { year: school + 13, month: 4, day: 1 } },
    { kind: 'adult', age: 18, date: dateInYear(born.year + 18, born.month, born.day, policy) },
  ];
  return milestones.sort((a, b) => compareDates(a.date, b.date));
}

/** 本厄の数え年。地域や寺社で違うので、広く使われるものだけにする。 */
const UNLUCKY_AGES = { men: [25, 42, 61], women: [19, 33, 37, 61] } as const;
export type UnluckyKind = keyof typeof UNLUCKY_AGES;

/** 今年が前厄・本厄・後厄に当たるか、次に迎える本厄。year は本厄の年。前後の年は前厄と後厄。すべて過ぎていれば undefined。 */
export function unluckyYear(born: CivilDate, today: CivilDate, kind: UnluckyKind): Readonly<{ year: number; age: number }> | undefined {
  return UNLUCKY_AGES[kind].map((age) => ({ age, year: born.year + age - 1 })).find(({ year }) => year + 1 >= today.year);
}
