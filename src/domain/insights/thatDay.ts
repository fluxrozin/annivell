import {
  addDays, compareDates, currentAge, dateInYear, dayOfWeek, diffDays, isValidCivilDate, LUNAR_MONTH, MAX_YEAR, moonOf, nextBirthday, seasonIndex,
  type BirthDate, type CivilDate, type LeapDayPolicy,
} from '../date/index.ts';

/** date の時点での満年齢。生年不明なら undefined、まだ生まれていなければ 'unborn'。 */
export function ageOn(birth: BirthDate, date: CivilDate, policy: LeapDayPolicy): number | 'unborn' | undefined {
  if (birth.year === undefined) return undefined;
  return currentAge(birth, date, policy) ?? 'unborn';
}

/** from の後に迎える何度目の誕生日が、次に来るか。from の当日の誕生日は数えない。from がこれから来る日なら undefined。 */
export function birthdaysSince(
  birth: BirthDate, from: CivilDate, today: CivilDate, policy: LeapDayPolicy,
): Readonly<{ count: number; daysUntil: number }> | undefined {
  if (compareDates(from, today) >= 0) return undefined;
  const first = nextBirthday(birth, addDays(from, 1), policy).date;
  const { date, daysUntil } = nextBirthday(birth, today, policy);
  return { count: date.year - first.year + 1, daysUntil };
}

/** 月齢の差（日）。新月をまたぐ差は、近い方で測る。 */
function moonGap(a: CivilDate, b: CivilDate): number {
  const gap = Math.abs(moonOf(a).age - moonOf(b).age);
  return Math.min(gap, Math.abs(LUNAR_MONTH - gap));
}

/** 今年の同じ月日が、当日と同じ曜日か、同じ形の月になるか。候は毎年ほぼ同じなので比べない。 */
export function sameThisYear(
  date: CivilDate, today: CivilDate, policy: LeapDayPolicy,
): Readonly<{ date: CivilDate; weekday: boolean; moon: boolean }> | undefined {
  if (today.year <= date.year) return undefined;
  const now = dateInYear(today.year, date.month, date.day, policy);
  const same = { date: now, weekday: dayOfWeek(now) === dayOfWeek(date), moon: moonGap(now, date) < 1 };
  return same.weekday || same.moon ? same : undefined;
}

/** 候は5日ほど続き、年によって初日が1日ほどずれる。 */
const SEASON_DAYS = 6;
/** 月と太陽の暦は19年でほぼ一巡するので、2巡分を調べる。 */
const SEARCH_YEARS = 38;

/** 月齢と候の両方が当日と重なる、次の日。今日を含む。date がこれから来る日なら undefined。 */
export function lunarReturn(date: CivilDate, today: CivilDate): CivilDate | undefined {
  if (compareDates(date, today) >= 0) return undefined;
  const season = seasonIndex(date);
  for (let year = Math.max(today.year, date.year + 1); year <= Math.min(today.year + SEARCH_YEARS, MAX_YEAR - 1); year += 1) {
    const center = isValidCivilDate({ ...date, year }) ? { ...date, year } : { year, month: 2, day: 28 };
    const best = Array.from({ length: SEASON_DAYS * 2 + 1 }, (_, i) => addDays(center, i - SEASON_DAYS))
      .filter((day) => diffDays(today, day) >= 0 && seasonIndex(day) === season)
      .map((day) => ({ day, gap: moonGap(day, date) }))
      .sort((a, b) => a.gap - b.gap)[0];
    if (best && best.gap < 0.5) return best.day;
  }
  return undefined;
}
