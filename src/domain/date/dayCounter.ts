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

/** 経過した期間を分ける単位。どれも選ばなければ日数だけ。 */
export type SpanUnits = Readonly<{ years: boolean; months: boolean; weeks: boolean }>;
export type Span = Readonly<{ years: number; months: number; weeks: number; days: number }>;

/** 選んだ単位に大きい順に分け、残りを日数にする。選んでいない単位は0。「1日目」設定の影響を受けない。 */
export function splitSpan(
  start: CivilDate, today: CivilDate, units: SpanUnits, policy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY,
): Span {
  const total = monthsAndDays(start, today, policy).months;
  const years = units.years ? Math.floor(total / 12) : 0;
  const months = units.months ? total - years * 12 : 0;
  const rest = diffDays(addMonths(start, years * 12 + months, policy), today);
  const weeks = units.weeks ? Math.floor(rest / 7) : 0;
  return { years, months, weeks, days: rest - weeks * 7 };
}
