import {
  compareDates, dayCount, monthsAndDays, weeksAndDays, yearsMonthsAndDays,
  type CivilDate, type CountStartMode, type EventSchedule, type LeapDayPolicy, type MilestoneRule, type RecurrenceRule,
} from '../date/index.ts';

export const COUNT_START_MODES = ['zeroBased', 'oneBased'] as const satisfies readonly CountStartMode[];

export const DISPLAY_FORMATS = ['days', 'weeksDays', 'monthsDays', 'yearsMonthsDays', 'years'] as const;
export type DisplayFormat = (typeof DISPLAY_FORMATS)[number];

export type AnniversaryContent = EventSchedule & Readonly<{
  title: string;
  /** 空文字ならメモなし */
  note: string;
  displayFormat: DisplayFormat;
  /** この記念日を通知するか。設定で記念日の通知がオンのときだけ効く */
  notify: boolean;
}>;

export type Anniversary = AnniversaryContent & Readonly<{ id: string }>;

/** 節目の設定を、編集画面で扱いやすい形にしたもの。 */
export type TargetChoice = Readonly<{
  yearly: boolean;
  /** 「○日ごと」。undefined ならなし */
  dayInterval: number | undefined;
  /** 特定の日数 */
  exactDays: readonly number[];
}>;

/** 節目の初期値。今日までの日は周年と100日ごと、これから来る日はなし。 */
export function defaultTargets(date: CivilDate, today: CivilDate): TargetChoice {
  return compareDates(date, today) > 0
    ? { yearly: false, dayInterval: undefined, exactDays: [] }
    : { yearly: true, dayInterval: 100, exactDays: [] };
}

type Rules = Readonly<{ recurrenceRules: readonly RecurrenceRule[]; milestoneRules: readonly MilestoneRule[] }>;

/** ruleId は内容から決める。同じ規則なら保存し直しても変わらず、通知の識別に使える。 */
export function rulesFrom({ yearly, dayInterval, exactDays }: TargetChoice): Rules {
  const days = [...new Set(exactDays)].sort((a, b) => a - b);
  return {
    recurrenceRules: yearly ? [{ ruleId: 'year-1', kind: 'interval', unit: 'year', value: 1, enabled: true }] : [],
    milestoneRules: [
      ...(dayInterval === undefined ? [] : [{ ruleId: `every-${dayInterval}`, kind: 'interval', value: dayInterval, enabled: true } as const]),
      ...days.map((value) => ({ ruleId: `day-${value}`, kind: 'exact', value, enabled: true } as const)),
    ],
  };
}

export function targetsOf({ recurrenceRules, milestoneRules }: Rules): TargetChoice {
  const active = milestoneRules.filter((r) => r.enabled);
  return {
    yearly: recurrenceRules.some((r) => r.enabled && r.unit === 'year' && r.kind === 'interval' && r.value === 1),
    dayInterval: active.find((r) => r.kind === 'interval')?.value,
    exactDays: active.filter((r) => r.kind === 'exact').map((r) => r.value),
  };
}

export type Count =
  | ReturnType<typeof dayCount>
  | Readonly<{ kind: 'weeksDays'; weeks: number; days: number }>
  | Readonly<{ kind: 'monthsDays'; months: number; days: number }>
  | Readonly<{ kind: 'yearsMonthsDays'; years: number; months: number; days: number }>
  | Readonly<{ kind: 'years'; years: number }>;

/** 表示形式に従って数える。対象日より前は、形式によらず「あと○日」。 */
export function countOf(
  { date, countStartMode }: Pick<Anniversary, 'date' | 'countStartMode'>,
  format: DisplayFormat, today: CivilDate, policy: LeapDayPolicy,
): Count {
  if (format === 'days' || compareDates(date, today) > 0) return dayCount(date, today, countStartMode);
  switch (format) {
    case 'weeksDays': return { kind: 'weeksDays', ...weeksAndDays(date, today) };
    case 'monthsDays': return { kind: 'monthsDays', ...monthsAndDays(date, today, policy) };
    case 'yearsMonthsDays': return { kind: 'yearsMonthsDays', ...yearsMonthsAndDays(date, today, policy) };
    case 'years': return { kind: 'years', years: yearsMonthsAndDays(date, today, policy).years };
  }
}
