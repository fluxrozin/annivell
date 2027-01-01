import {
  compareDates, dateInYear, DEFAULT_LEAP_DAY_POLICY, diffDays, isValidCivilDate,
  type CivilDate, type LeapDayPolicy,
} from './civilDate.ts';

/** year がなければ生年不明。仮の年を入れてはならない。 */
export type BirthDate = Readonly<{ year?: number; month: number; day: number }>;

export type NextBirthday = Readonly<{
  date: CivilDate;
  daysUntil: number;
  /** 次に迎える年齢。生年不明、または生年月日が未来なら undefined。 */
  turningAge: number | undefined;
}>;

const ANY_LEAP_YEAR = 2000;

export function isValidBirthDate({ year, month, day }: BirthDate): boolean {
  return isValidCivilDate({ year: year ?? ANY_LEAP_YEAR, month, day });
}

function assertValid(birth: BirthDate): void {
  if (!isValidBirthDate(birth)) throw new RangeError('Invalid birth date');
}

/** 計算に使える完全な生年月日。生年不明や未来日なら undefined。 */
export function knownBirthDate(birth: BirthDate, today: CivilDate): CivilDate | undefined {
  assertValid(birth);
  if (birth.year === undefined) return undefined;
  const date = { year: birth.year, month: birth.month, day: birth.day };
  return compareDates(date, today) <= 0 ? date : undefined;
}

/** 今日が誕生日なら今日を返す。生年月日が未来なら、生まれる日より前の年は数えず、その日を返す。 */
export function nextBirthday(
  birth: BirthDate, today: CivilDate, policy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY,
): NextBirthday {
  assertValid(birth);
  const known = knownBirthDate(birth, today);
  const from = birth.year === undefined || known ? today : { ...birth, year: birth.year };
  const sameYear = dateInYear(from.year, birth.month, birth.day, policy);
  const date = compareDates(sameYear, from) >= 0
    ? sameYear
    : dateInYear(from.year + 1, birth.month, birth.day, policy);
  return { date, daysUntil: diffDays(today, date), turningAge: known && date.year - known.year };
}

/** today 時点の満年齢。生年不明、または生年月日が未来なら undefined。 */
export function currentAge(
  birth: BirthDate, today: CivilDate, policy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY,
): number | undefined {
  const known = knownBirthDate(birth, today);
  if (!known) return undefined;
  const thisYear = dateInYear(today.year, known.month, known.day, policy);
  return today.year - known.year - (compareDates(thisYear, today) > 0 ? 1 : 0);
}
