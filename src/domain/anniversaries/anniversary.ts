import {
  compareDates, dayCount, splitSpan, type CivilDate, type CountStartMode, type DayCount, type EventSchedule, type LeapDayPolicy, type MilestoneRule, type RecurrenceRule,
  type Span, type SpanUnits,
} from '../date/index.ts';
import type { BackgroundName } from '../photo/background.ts';
import type { PhotoFraming } from '../photo/framing.ts';

export const COUNT_START_MODES = ['zeroBased', 'oneBased'] as const satisfies readonly CountStartMode[];

export type AnniversaryContent = EventSchedule & Readonly<{
  title: string;
  /** 空文字ならメモなし */
  note: string;
  /** 経過日数を、年・月・週に分けて表示するか */
  units: SpanUnits;
  /** この記念日を通知するか。設定で記念日の通知がオンのときだけ効く */
  notify: boolean;
  /** アプリ内に保存した写真のファイル名。空文字なら写真なし */
  photo: string;
  /** 写真の位置・大きさ・向き。null なら調整なし */
  photoFraming: PhotoFraming | null;
  /** 写真がないときの背景色。null なら id から決める */
  background: BackgroundName | null;
  /** 関連付けた連絡先の ID。空文字ならなし。連絡先が消えても残る */
  personId: string;
  favorite: boolean;
  /** 重複のない、名前順のタグ */
  tags: readonly string[];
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

/** 単位を選んでいれば span、日数だけなら dayCount の結果。対象日より前は、常に「あと○日」。 */
export type Count = DayCount | Readonly<{ kind: 'span' }> & Span;

export function countOf(
  { date, countStartMode, units }: Pick<Anniversary, 'date' | 'countStartMode' | 'units'>, today: CivilDate, policy: LeapDayPolicy,
): Count {
  if (!(units.years || units.months || units.weeks) || compareDates(date, today) > 0) return dayCount(date, today, countStartMode);
  return { kind: 'span', ...splitSpan(date, today, units, policy) };
}
