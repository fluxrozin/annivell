import {
  addDays, currentAge, dateInYear, diffDays, nextBirthday, type CivilDate, type LeapDayPolicy,
} from '../date/index.ts';

/** 生後しばらくの節目。その後は1,000日ごと。 */
const EARLY_MILESTONES = [100, 500];
const MILESTONE_INTERVAL = 1000;

export type DayMilestone = Readonly<{ days: number; date: CivilDate; daysUntil: number }>;

/** 生まれてからの日数の、次の節目。今日が節目なら今日を返す。 */
export function nextDayMilestone(born: CivilDate, today: CivilDate): DayMilestone {
  const elapsed = diffDays(born, today);
  const days = EARLY_MILESTONES.find((milestone) => milestone >= elapsed)
    ?? Math.ceil(elapsed / MILESTONE_INTERVAL) * MILESTONE_INTERVAL;
  return { days, date: addDays(born, days), daysUntil: days - elapsed };
}

/** 数え年。生まれた年を1歳とし、1月1日に1つ増える。 */
export const traditionalAge = (born: CivilDate, today: CivilDate): number => today.year - born.year + 1;

/** 長寿のお祝い。数え年ではなく満年齢で数える。 */
const LONGEVITY: ReadonlyMap<number, string> = new Map([
  [60, '還暦'], [70, '古希'], [77, '喜寿'], [80, '傘寿'], [88, '米寿'], [90, '卒寿'], [99, '白寿'], [100, '百寿'],
]);

export type Longevity = Readonly<{ name: string; age: number; date: CivilDate; daysUntil: number }>;

/** その満年齢の、長寿のお祝いの名前 */
export const longevityName = (age: number): string | undefined => LONGEVITY.get(age);

/** 長寿のお祝いを迎える日のすべて。早い順。 */
export const longevityDates = (born: CivilDate, policy: LeapDayPolicy): readonly Omit<Longevity, 'daysUntil'>[] =>
  [...LONGEVITY].map(([age, name]) => ({ name, age, date: dateInYear(born.year + age, born.month, born.day, policy) }));

/** 次の誕生日か、今の年齢が長寿のお祝いに当たるときだけ返す。両方なら次の誕生日を優先する。過ぎた日の daysUntil は負。 */
export function longevityCelebration(born: CivilDate, today: CivilDate, policy: LeapDayPolicy): Longevity | undefined {
  for (const age of [nextBirthday(born, today, policy).turningAge, currentAge(born, today, policy)]) {
    const name = age === undefined ? undefined : LONGEVITY.get(age);
    if (age === undefined || name === undefined) continue;
    const date = dateInYear(born.year + age, born.month, born.day, policy);
    return { name, age, date, daysUntil: diffDays(today, date) };
  }
  return undefined;
}
