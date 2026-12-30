import {
  addMonths, compareDates, DEFAULT_LEAP_DAY_POLICY, diffDays, type CivilDate, type LeapDayPolicy,
} from './civilDate.ts';

export type CountStartMode = 'zeroBased' | 'oneBased';

export type DayCount =
  /** 起算日・対象日より前：「あと days 日」 */
  | Readonly<{ kind: 'until'; days: number }>
  /** 「days 日」 */
  | Readonly<{ kind: 'elapsed'; days: number }>
  /** 「day 日目」 */
  | Readonly<{ kind: 'ordinal'; day: number }>;

export function dayCount(start: CivilDate, today: CivilDate, mode: CountStartMode): DayCount {
  const days = diffDays(start, today);
  if (days < 0) return { kind: 'until', days: -days };
  return mode === 'oneBased' ? { kind: 'ordinal', day: days + 1 } : { kind: 'elapsed', days };
}

function assertStarted(start: CivilDate, today: CivilDate): void {
  if (compareDates(start, today) > 0) throw new RangeError('Start date is after today');
}

/** 週＋日。「1日目」設定の影響を受けない。 */
export function weeksAndDays(start: CivilDate, today: CivilDate): { weeks: number; days: number } {
  assertStarted(start, today);
  const days = diffDays(start, today);
  return { weeks: Math.floor(days / 7), days: days % 7 };
}

/** 暦上の満月数と残り日数。「1日目」設定の影響を受けない。 */
export function monthsAndDays(
  start: CivilDate, today: CivilDate, policy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY,
): { months: number; days: number } {
  assertStarted(start, today);
  let months = (today.year - start.year) * 12 + (today.month - start.month);
  // 同じ月の中でまだ応当日に達していないか、mar1 で応当日が翌月にずれた場合に1つ戻す。
  if (compareDates(addMonths(start, months, policy), today) > 0) months -= 1;
  return { months, days: diffDays(addMonths(start, months, policy), today) };
}

export function yearsMonthsAndDays(
  start: CivilDate, today: CivilDate, policy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY,
): { years: number; months: number; days: number } {
  const { months, days } = monthsAndDays(start, today, policy);
  return { years: Math.floor(months / 12), months: months % 12, days };
}
