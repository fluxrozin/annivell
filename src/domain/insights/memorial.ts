import { compareDates, dateInYear, diffDays, type CivilDate, type LeapDayPolicy } from '../date/index.ts';

/** 年回忌。亡くなった年を1と数える（一周忌だけは1年後）。宗派や地域で違うので、広く営まれるものだけにする。 */
const SERVICES: readonly (readonly [years: number, name: string])[] = [
  [1, '一周忌'], [2, '三回忌'], [6, '七回忌'], [12, '十三回忌'], [16, '十七回忌'], [22, '二十三回忌'], [26, '二十七回忌'], [32, '三十三回忌'], [49, '五十回忌'],
];

/** 次の年回忌。今日を含む。五十回忌を過ぎたか、date がこれから来る日なら undefined。 */
export function nextMemorialService(
  date: CivilDate, today: CivilDate, policy: LeapDayPolicy,
): Readonly<{ name: string; date: CivilDate; daysUntil: number }> | undefined {
  if (compareDates(date, today) > 0) return undefined;
  return SERVICES.map(([years, name]) => {
    const day = dateInYear(date.year + years, date.month, date.day, policy);
    return { name, date: day, daysUntil: diffDays(today, day) };
  }).find(({ daysUntil }) => daysUntil >= 0);
}
