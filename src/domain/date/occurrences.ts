import {
  addMonths, compareDates, DEFAULT_LEAP_DAY_POLICY, diffDays, fromEpochDay, isEpochDayInRange,
  MAX_YEAR, toEpochDay, type CivilDate, type LeapDayPolicy,
} from './civilDate.ts';
import type { CountStartMode } from './dayCounter.ts';

type Rule = Readonly<{
  ruleId: string;
  /** interval: value ごとに繰り返す / exact: value に達した1回だけ */
  kind: 'interval' | 'exact';
  /** 正の整数 */
  value: number;
  enabled: boolean;
}>;

/** 周年・月次。暦ベースの規則はここだけで表す。 */
export type RecurrenceRule = Rule & Readonly<{ unit: 'month' | 'year' }>;

/** 日数の節目。 */
export type MilestoneRule = Rule;

export type EventSchedule = Readonly<{
  date: CivilDate;
  /** 終わった日。この日より後の節目は来ない。null か省略なら続いている */
  endDate?: CivilDate | null;
  countStartMode: CountStartMode;
  recurrenceRules: readonly RecurrenceRule[];
  milestoneRules: readonly MilestoneRule[];
}>;

export type Occurrence = Readonly<
  { date: CivilDate; daysUntil: number } & (
    /** 起算日・対象日そのもの */
    | { kind: 'eventDate' }
    /** 「amount 周年」「amount か月」 */
    | { kind: 'recurrence'; ruleId: string; unit: 'month' | 'year'; amount: number }
    /** 「amount 日」または「amount 日目」 */
    | { kind: 'milestone'; ruleId: string; amount: number }
  )
>;

export type NextTarget = Readonly<{
  date: CivilDate;
  daysUntil: number;
  /** 同じ日に重なったものをすべて含む。 */
  occurrences: readonly Occurrence[];
}>;

function assertPositiveInteger(value: number): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`Rule value must be a positive integer: ${value}`);
  }
}

function nextRecurrence(
  { date: start }: EventSchedule, rule: RecurrenceRule, today: CivilDate, policy: LeapDayPolicy,
): Occurrence | undefined {
  assertPositiveInteger(rule.value);
  const monthsPerUnit = rule.unit === 'year' ? 12 : 1;
  const step = rule.value * monthsPerUnit;
  const startMonth = start.year * 12 + start.month - 1;
  const at = (months: number): CivilDate | undefined =>
    startMonth + months < (MAX_YEAR + 1) * 12 ? addMonths(start, months, policy) : undefined;

  let months = step;
  if (rule.kind === 'interval') {
    // 応当日は月内か翌月1日なので、今日の前月以降だけを調べれば足りる。
    const monthsToToday = today.year * 12 + today.month - 1 - startMonth;
    months = Math.max(1, Math.ceil((monthsToToday - 1) / step)) * step;
    for (let date = at(months); date && compareDates(date, today) < 0; date = at(months)) months += step;
  }
  const date = at(months);
  if (!date || compareDates(date, today) < 0) return undefined;
  return {
    kind: 'recurrence', ruleId: rule.ruleId, unit: rule.unit, amount: months / monthsPerUnit,
    date, daysUntil: diffDays(today, date),
  };
}

function nextMilestone(
  { date: start, countStartMode }: EventSchedule, rule: MilestoneRule, today: CivilDate,
): Occurrence | undefined {
  assertPositiveInteger(rule.value);
  const offset = countStartMode === 'oneBased' ? 1 : 0;
  const reached = diffDays(start, today) + offset;
  const amount = rule.kind === 'exact'
    ? rule.value
    : Math.max(1, Math.ceil(reached / rule.value)) * rule.value;
  const epochDay = toEpochDay(start) + amount - offset;
  if (amount < reached || !isEpochDayInRange(epochDay)) return undefined;
  const date = fromEpochDay(epochDay);
  return { kind: 'milestone', ruleId: rule.ruleId, amount, date, daysUntil: diffDays(today, date) };
}

/** 有効な規則ごとに次の到来日を1件ずつ、早い順に返す。今日の到来を含み、同じ日数の節目は1件にまとめる。 */
export function nextOccurrences(
  event: EventSchedule, today: CivilDate, policy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY,
): Occurrence[] {
  const found: (Occurrence | undefined)[] = [];
  const daysUntil = diffDays(today, event.date);
  if (daysUntil >= 0) found.push({ kind: 'eventDate', date: event.date, daysUntil });
  for (const rule of event.recurrenceRules) if (rule.enabled) found.push(nextRecurrence(event, rule, today, policy));
  // 「100日ごと」と「100日」のように、同じ日数になる規則は先のものだけを残す。
  const amounts = new Set<number>();
  for (const rule of event.milestoneRules) {
    const next = rule.enabled ? nextMilestone(event, rule, today) : undefined;
    if (next?.kind !== 'milestone' || amounts.has(next.amount)) continue;
    amounts.add(next.amount);
    found.push(next);
  }
  const { endDate } = event;
  const occurrences = found.filter((o) => o !== undefined && !(endDate && compareDates(o.date, endDate) > 0)) as Occurrence[];
  // 周年の日には「12か月」を重ねて出さない。
  const isYear = (o: Occurrence) => o.kind === 'recurrence' && o.unit === 'year';
  const years = new Set(occurrences.filter(isYear).map((o) => o.daysUntil));
  return occurrences.filter((o) => !(o.kind === 'recurrence' && o.unit === 'month' && years.has(o.daysUntil)))
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

/** 近日一覧に出す最も近い対象日。なければ undefined（一覧に出さない）。 */
export function nextTarget(
  event: EventSchedule, today: CivilDate, policy: LeapDayPolicy = DEFAULT_LEAP_DAY_POLICY,
): NextTarget | undefined {
  const all = nextOccurrences(event, today, policy);
  const first = all[0];
  return first && {
    date: first.date, daysUntil: first.daysUntil,
    occurrences: all.filter((o) => o.daysUntil === first.daysUntil),
  };
}

/** 保存した内容やバックアップから読んだ規則を確かめる。 */
export function isMilestoneRule(value: unknown): value is MilestoneRule {
  if (typeof value !== 'object' || value === null) return false;
  const rule = value as Record<string, unknown>;
  return typeof rule['ruleId'] === 'string' && (rule['kind'] === 'interval' || rule['kind'] === 'exact')
    && Number.isSafeInteger(rule['value']) && Number(rule['value']) > 0 && typeof rule['enabled'] === 'boolean';
}

export function isRecurrenceRule(value: unknown): value is RecurrenceRule {
  return isMilestoneRule(value) && ['month', 'year'].includes((value as Partial<RecurrenceRule>).unit ?? '');
}
