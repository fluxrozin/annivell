// 日付はすべて架空。決まりは docs/development.md の「日付の計算」にある。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays, addMonths, civilDate, compareDates, currentAge, dayCount, dayOfWeek, diffDays, formatDate, fromEpochDay,
  isValidBirthDate, localToday, monthsAndDays, nextBirthday, nextOccurrences, nextTarget, parseDate, toEpochDay,
  splitSpan, type SpanUnits,
  type CivilDate, type EventSchedule, type LeapDayPolicy, type MilestoneRule, type RecurrenceRule,
} from './index.ts';

const d = (iso: string): CivilDate => {
  const [y, m, day] = iso.split('-').map(Number);
  return civilDate(y!, m!, day!);
};
const iso = ({ year, month, day }: CivilDate): string =>
  `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
const every = (value: number): MilestoneRule => ({ ruleId: `every${value}`, kind: 'interval', value, enabled: true });
const exact = (value: number): MilestoneRule => ({ ruleId: `exact${value}`, kind: 'exact', value, enabled: true });
const yearly: RecurrenceRule = { ruleId: 'yearly', unit: 'year', kind: 'interval', value: 1, enabled: true };
const monthly: RecurrenceRule = { ruleId: 'monthly', unit: 'month', kind: 'interval', value: 1, enabled: true };
const event = (date: string, rest: Partial<EventSchedule> = {}): EventSchedule => ({
  date: d(date), countStartMode: 'zeroBased', recurrenceRules: [], milestoneRules: [], ...rest,
});

const today = d('2026-12-30');
const start = d('2015-11-20');

test('通算日は標準の Date と一致し、往復できる', () => {
  const first = toEpochDay(d('0001-01-01'));
  const last = toEpochDay(d('9999-12-31'));
  for (let n = first; n <= last; n++) {
    const js = new Date(n * 86400000);
    const date = fromEpochDay(n);
    assert.deepEqual(date, { year: js.getUTCFullYear(), month: js.getUTCMonth() + 1, day: js.getUTCDate() });
    assert.equal(toEpochDay(date), n);
    assert.equal(dayOfWeek(date), js.getUTCDay());
  }
});

test('不正な日付と範囲外を拒否する', () => {
  for (const [y, m, day] of [[2025, 2, 29], [2026, 13, 1], [2026, 4, 31], [0, 1, 1], [2026, 1, 0], [2026.5, 1, 1], [NaN, 1, 1]]) {
    assert.throws(() => civilDate(y!, m!, day!), RangeError);
  }
  assert.throws(() => addDays(d('9999-12-31'), 1), RangeError);
  assert.throws(() => addDays(d('0001-01-01'), -1), RangeError);
});

test('保存する日付の文字は、読み戻せる。形の違うものと、ない日付は読まない', () => {
  for (const date of [civilDate(2024, 2, 29), civilDate(1, 1, 1), civilDate(9999, 12, 31)]) assert.deepEqual(parseDate(formatDate(date)), date);
  assert.equal(formatDate(civilDate(987, 6, 5)), '0987-06-05');
  for (const text of ['2025-02-29', '2025-2-1', '2025/02/01', '', null, undefined]) assert.equal(parseDate(text), undefined, String(text));
});

test('暦日差は年末・閏日をまたいでも正しい', () => {
  assert.equal(diffDays(d('2026-12-31'), d('2027-01-01')), 1);
  assert.equal(diffDays(d('2024-02-28'), d('2024-03-01')), 2);
  assert.equal(diffDays(d('2025-02-28'), d('2025-03-01')), 1);
});

test('経過日数と「○日目」を区別する', () => {
  assert.deepEqual(dayCount(start, today, 'zeroBased'), { kind: 'elapsed', days: 4058 });
  assert.deepEqual(dayCount(start, today, 'oneBased'), { kind: 'ordinal', day: 4059 });
  assert.deepEqual(dayCount(d('2026-05-05'), today, 'zeroBased'), { kind: 'elapsed', days: 239 });
  assert.deepEqual(dayCount(d('2020-10-03'), today, 'zeroBased'), { kind: 'elapsed', days: 2279 });
  assert.deepEqual(dayCount(today, today, 'zeroBased'), { kind: 'elapsed', days: 0 });
  assert.deepEqual(dayCount(today, today, 'oneBased'), { kind: 'ordinal', day: 1 });
  assert.deepEqual(dayCount(addDays(today, 1), today, 'zeroBased'), { kind: 'until', days: 1 });
  assert.deepEqual(dayCount(addDays(today, 1), today, 'oneBased'), { kind: 'until', days: 1 });
});

test('週・月・年の換算', () => {
  const split = (units: Partial<SpanUnits>) =>
    Object.values(splitSpan(start, today, { years: false, months: false, weeks: false, ...units }));
  assert.deepEqual(split({}), [0, 0, 0, 4058]);
  assert.deepEqual(split({ weeks: true }), [0, 0, 579, 5]);
  assert.deepEqual(split({ months: true }), [0, 133, 0, 10]);
  assert.deepEqual(split({ years: true }), [11, 0, 0, 40]);
  assert.deepEqual(split({ years: true, months: true }), [11, 1, 0, 10]);
  assert.deepEqual(split({ years: true, weeks: true }), [11, 0, 5, 5]);
  assert.deepEqual(split({ years: true, months: true, weeks: true }), [11, 1, 1, 3]);
  assert.deepEqual(monthsAndDays(d('2026-01-31'), d('2026-02-28')), { months: 1, days: 0 });
  assert.deepEqual(monthsAndDays(d('2026-01-31'), d('2026-03-01')), { months: 1, days: 1 });
  assert.deepEqual(monthsAndDays(d('2000-02-29'), d('2027-02-28'), 'feb28'), { months: 324, days: 0 });
  assert.deepEqual(monthsAndDays(d('2000-02-29'), d('2027-02-28'), 'mar1'), { months: 323, days: 30 });
  assert.deepEqual(monthsAndDays(d('2000-02-29'), d('2027-03-01'), 'mar1'), { months: 324, days: 0 });
  assert.throws(() => monthsAndDays(addDays(today, 1), today), RangeError);
});

test('満月数は「応当日が今日以前となる最大の月数」に一致する', () => {
  for (const policy of ['feb28', 'mar1'] as LeapDayPolicy[]) {
    for (const s of ['2023-12-31', '2024-01-30', '2024-02-29', '2024-03-15']) {
      for (let n = 0; n < 1600; n++) {
        const t = addDays(d(s), n);
        let m = 0;
        while (compareDates(addMonths(d(s), m + 1, policy), t) <= 0) m++;
        assert.deepEqual(monthsAndDays(d(s), t, policy), { months: m, days: diffDays(addMonths(d(s), m, policy), t) });
      }
    }
  }
});

test('N日記念と周年', () => {
  const next = (e: EventSchedule): [string, number] => {
    const target = nextTarget(e, today);
    assert.ok(target);
    return [iso(target.date), target.daysUntil];
  };
  assert.deepEqual(next(event('2015-11-20', { milestoneRules: [exact(4100)] })), ['2027-02-10', 42]);
  assert.deepEqual(next(event('2015-11-20', { milestoneRules: [every(100)] })), ['2027-02-10', 42]);
  assert.deepEqual(next(event('2015-11-20', { milestoneRules: [every(100)], countStartMode: 'oneBased' })), ['2027-02-09', 41]);
  assert.deepEqual(next(event('2015-11-20', { milestoneRules: [exact(5000)] })), ['2029-07-29', 942]);
  // 周年は「1日目」設定でずれない
  for (const countStartMode of ['zeroBased', 'oneBased'] as const) {
    const target = nextTarget(event('2015-11-20', { recurrenceRules: [yearly], countStartMode }), today);
    assert.deepEqual(target?.occurrences, [
      { kind: 'recurrence', ruleId: 'yearly', unit: 'year', amount: 12, date: d('2027-11-20'), daysUntil: 325 },
    ]);
  }
});

test('当日の節目は今日に含め、翌日には次へ進む', () => {
  const e = event('2015-11-20', { milestoneRules: [every(100)] });
  assert.equal(nextTarget(e, d('2027-02-10'))?.daysUntil, 0);
  assert.equal(nextTarget(e, d('2027-02-11'))?.daysUntil, 99);
});

test('毎月の繰り返しは月末でドリフトしない', () => {
  const e = event('2026-01-31', { recurrenceRules: [monthly] });
  const dates: string[] = [];
  for (let t = d('2026-02-01'); dates.length < 3;) {
    const target = nextTarget(e, t);
    assert.ok(target);
    dates.push(iso(target.date));
    t = addDays(target.date, 1);
  }
  assert.deepEqual(dates, ['2026-02-28', '2026-03-31', '2026-04-30']);
});

test('同じ日に重なった周年と節目を両方残す', () => {
  const e = event('2025-06-10', { recurrenceRules: [yearly], milestoneRules: [exact(365), exact(500)] });
  const target = nextTarget(e, d('2026-06-01'));
  assert.equal(iso(target!.date), '2026-06-10');
  assert.deepEqual(target?.occurrences.map((o) => o.kind), ['recurrence', 'milestone']);
});

test('予定日は当日まで対象になり、過ぎたら規則がない限り消える', () => {
  const trip = event('2026-12-30');
  assert.equal(nextTarget(trip, d('2026-12-29'))?.daysUntil, 1);
  assert.equal(nextTarget(trip, today)?.daysUntil, 0);
  assert.equal(nextTarget(trip, d('2026-12-31')), undefined);
  assert.deepEqual(dayCount(trip.date, d('2026-12-31'), 'zeroBased'), { kind: 'elapsed', days: 1 });
});

test('無効・到達済み・範囲外の規則は対象にせず、不正な値は拒否する', () => {
  const none = (e: EventSchedule): void => assert.equal(nextTarget(e, today), undefined);
  none(event('2015-11-20', { recurrenceRules: [{ ...yearly, enabled: false }] }));
  none(event('2015-11-20', { milestoneRules: [exact(100)] }));
  none(event('2015-11-20', { milestoneRules: [exact(Number.MAX_SAFE_INTEGER)] }));
  none(event('2015-11-20', { recurrenceRules: [{ ...yearly, value: Number.MAX_SAFE_INTEGER }] }));
  for (const value of [0, -1, 1.5, NaN, Infinity]) {
    assert.throws(() => nextTarget(event('2015-11-20', { milestoneRules: [every(value)] }), today), RangeError);
    assert.throws(() => nextTarget(event('2015-11-20', { recurrenceRules: [{ ...monthly, value }] }), today), RangeError);
  }
});

test('次回の計算は、全候補を順に調べた結果と一致する', () => {
  for (const policy of ['feb28', 'mar1'] as LeapDayPolicy[]) {
    for (const s of ['2023-12-31', '2024-02-29', '2025-01-30']) {
      for (const [unit, value] of [['month', 1], ['month', 5], ['year', 1], ['year', 3]] as const) {
        const rule: RecurrenceRule = { ruleId: 'r', unit, kind: 'interval', value, enabled: true };
        for (let n = -40; n < 1600; n++) {
          const t = addDays(d(s), n);
          const step = unit === 'year' ? value * 12 : value;
          let m = step;
          while (compareDates(addMonths(d(s), m, policy), t) < 0) m += step;
          const found = nextOccurrences(event(s, { recurrenceRules: [rule] }), t, policy).find((o) => o.kind === 'recurrence');
          assert.equal(iso(found!.date), iso(addMonths(d(s), m, policy)), `${s} ${unit}${value} ${iso(t)} ${policy}`);
        }
      }
    }
  }
});

test('誕生日：次の年齢・現在の年齢・当日', () => {
  const birth = { year: 1990, month: 1, day: 5 };
  assert.deepEqual(nextBirthday(birth, today), { date: d('2027-01-05'), daysUntil: 6, turningAge: 37 });
  assert.equal(dayOfWeek(d('2027-01-05')), 2);
  assert.equal(currentAge(birth, today), 36);
  assert.deepEqual(nextBirthday(birth, d('2027-01-05')), { date: d('2027-01-05'), daysUntil: 0, turningAge: 37 });
  assert.equal(currentAge(birth, d('2027-01-05')), 37);
});

test('生年不明・未来の生年では年齢を出さない', () => {
  const noYear = { month: 2, day: 14 };
  assert.deepEqual(nextBirthday(noYear, today), { date: d('2027-02-14'), daysUntil: 46, turningAge: undefined });
  assert.equal(currentAge(noYear, today), undefined);
  const future = { year: 2030, month: 2, day: 14 };
  // 生まれる前の年の同じ月日は、誕生日に数えない。
  assert.deepEqual(nextBirthday(future, today), { date: d('2030-02-14'), daysUntil: 1142, turningAge: undefined });
  const leap = { year: 2028, month: 2, day: 29 };
  for (const policy of ['feb28', 'mar1'] as const) assert.deepEqual(nextBirthday(leap, today, policy).date, d('2028-02-29'));
  assert.equal(currentAge(future, today), undefined);
  assert.ok(isValidBirthDate({ month: 2, day: 29 }));
  assert.ok(!isValidBirthDate({ year: 2025, month: 2, day: 29 }));
  assert.throws(() => nextBirthday({ month: 2, day: 30 }, today), RangeError);
});

test('2月29日生まれ', () => {
  const birth = { year: 2000, month: 2, day: 29 };
  assert.deepEqual(nextBirthday(birth, d('2027-02-28')), { date: d('2027-02-28'), daysUntil: 0, turningAge: 27 });
  assert.equal(currentAge(birth, d('2027-02-28')), 27);
  assert.deepEqual(nextBirthday(birth, d('2027-02-28'), 'mar1'), { date: d('2027-03-01'), daysUntil: 1, turningAge: 27 });
  assert.equal(currentAge(birth, d('2027-02-28'), 'mar1'), 26);
  assert.deepEqual(nextBirthday(birth, d('2028-02-28')), { date: d('2028-02-29'), daysUntil: 1, turningAge: 28 });
  assert.equal(currentAge(birth, d('2028-02-28')), 27);
});

test('2月29日に見ても、2月28日生まれの次回誕生日を返す', () => {
  assert.deepEqual(nextBirthday({ month: 2, day: 28 }, d('2028-02-29')), {
    date: d('2029-02-28'), daysUntil: 365, turningAge: undefined,
  });
});

test('今日は端末のタイムゾーンで決まり、夏時間の切替日もずれない', () => {
  const original = process.env.TZ;
  const at = (tz: string, instant: string): string => {
    process.env.TZ = tz;
    return iso(localToday(() => new Date(instant)));
  };
  try {
    assert.equal(at('Asia/Tokyo', '2026-12-30T15:00:00Z'), '2026-12-31');
    assert.equal(at('America/Los_Angeles', '2026-12-30T15:00:00Z'), '2026-12-30');
    assert.equal(at('America/New_York', '2026-03-08T04:59:59Z'), '2026-03-07');
    assert.equal(at('America/New_York', '2026-03-08T05:00:00Z'), '2026-03-08');
    assert.equal(at('America/New_York', '2026-03-09T03:59:59Z'), '2026-03-08');
    assert.equal(at('America/New_York', '2026-03-09T04:00:00Z'), '2026-03-09');
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});
