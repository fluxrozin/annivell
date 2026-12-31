// 人物・日付はすべて架空。
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rulesFrom, type Anniversary, type TargetChoice } from '../anniversaries/index.ts';
import { civilDate, dayOfWeek, type BirthDate, type CivilDate } from '../date/index.ts';
import type { Person } from '../people/index.ts';
import { calendarItems, comingUp, monthWeeks, ringSlot, yearCounts, yearRange, type CalendarItem } from './index.ts';

const today = civilDate(2027, 1, 1);
const person = (id: string, birth: BirthDate): Person =>
  ({ id, birth, name: id, organization: undefined, phoneticName: undefined, nickname: undefined });
const event = (id: string, date: CivilDate, targets: Partial<TargetChoice> = {}, rest: Partial<Anniversary> = {}): Anniversary => ({
  id, title: id, note: '', date, endDate: null, countLabel: '', memorial: false, countStartMode: 'zeroBased', notify: true, photo: '', photoFraming: null,
  background: null, personIds: [], favorite: false, tags: [], units: { years: false, months: false, weeks: false },
  ...rulesFrom({ yearly: true, dayInterval: undefined, exactDays: [], ...targets }), ...rest,
});
const brief = (items: readonly CalendarItem[]) =>
  items.map((i) => [i.kind === 'birthday' ? i.person.id : i.event.id, `${i.date.year}-${i.date.month}-${i.date.day}`]);

test('期間の両端を含め、同じ日は誕生日を先に、過ぎた年も並べる', () => {
  const people = [person('last', { month: 1, day: 31 }), person('first', { year: 2000, month: 1, day: 1 }), person('out', { month: 2, day: 1 })];
  const items = calendarItems(people, [event('e', civilDate(2010, 1, 1))], civilDate(2020, 1, 1), civilDate(2020, 1, 31), 'feb28');
  assert.deepEqual(brief(items), [['first', '2020-1-1'], ['e', '2020-1-1'], ['last', '2020-1-31']]);
  assert.equal(items[0]?.kind === 'birthday' && items[0].age, 20);
});

test('生まれる前と、記念日の始まる前・終わった後は出さない。始まりの日は出す', () => {
  const year = (y: number) => brief(calendarItems(
    [person('p', { year: 2020, month: 5, day: 5 })], [event('e', civilDate(2020, 6, 6), {}, { endDate: civilDate(2022, 1, 1) })], ...yearRange(y), 'feb28'));
  assert.deepEqual(year(2019), []);
  assert.deepEqual(year(2020), [['p', '2020-5-5'], ['e', '2020-6-6']]);
  assert.deepEqual(year(2021), [['p', '2021-5-5'], ['e', '2021-6-6']]);
  assert.deepEqual(year(2022), [['p', '2022-5-5']]);
  const [born] = calendarItems([person('p', { year: 2020, month: 5, day: 5 })], [], ...yearRange(2020), 'feb28');
  assert.equal(born?.kind === 'birthday' && born.age, undefined, '生まれた日を0歳とは書かない');
});

test('2月29日は、設定した日に1年に1度だけ出る', () => {
  const dates = (policy: 'feb28' | 'mar1') => brief(calendarItems([person('p', { month: 2, day: 29 })], [], civilDate(2027, 1, 1), civilDate(2028, 12, 31), policy)).map(([, d]) => d);
  assert.deepEqual(dates('feb28'), ['2027-2-28', '2028-2-29']);
  assert.deepEqual(dates('mar1'), ['2027-3-1', '2028-2-29']);
});

test('近日。今日、7日以内、30日以内に分け、同じ記念日は3回まで', () => {
  const people = [person('d0', { month: 1, day: 1 }), person('d7', { month: 1, day: 8 }), person('d8', { month: 1, day: 9 }), person('d30', { month: 1, day: 31 }), person('d31', { month: 2, day: 1 })];
  const sections = comingUp(people, [], today, 'feb28');
  assert.deepEqual(sections.map(({ period, items }) => [period, brief(items).map(([id]) => id)]), [['today', ['d0']], ['days7', ['d7']], ['days30', ['d8', 'd30']]]);
  const daily = comingUp([], [event('daily', civilDate(2026, 1, 15), { dayInterval: 1 })], today, 'feb28');
  assert.deepEqual(daily.map(({ items }) => items.length), [1, 2]);
  assert.deepEqual(comingUp([], [], today, 'feb28'), []);
});

test('月の並び。週の始まりを変えられ、すべての日が正しい曜日の列に入る', () => {
  for (const first of [0, 1, 6]) {
    for (const [year, month] of [[2027, 1], [2027, 2], [2028, 2], [2026, 8]] as const) {
      const weeks = monthWeeks(year, month, first);
      assert.ok(weeks.every((week) => week.length === 7 && week.some((d) => d !== undefined)));
      weeks.forEach((week) => week.forEach((day, i) => { if (day !== undefined) assert.equal(dayOfWeek({ year, month, day }), (first + i) % 7); }));
      assert.deepEqual(weeks.flat().filter((d) => d !== undefined), Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => i + 1));
    }
  }
});

test('1年の件数。日、円環の区切り、合計が一致する', () => {
  assert.deepEqual([civilDate(2027, 1, 1), civilDate(2027, 1, 31), civilDate(2027, 2, 1), civilDate(2027, 12, 31)].map(ringSlot), [0, 3, 4, 47]);
  const items = calendarItems(
    [person('a', { month: 2, day: 28 }), person('b', { month: 2, day: 28 }), person('c', { month: 12, day: 31 })], [event('e', civilDate(2020, 3, 1), { dayInterval: 100 })], ...yearRange(2027), 'feb28');
  const { total, days, slots } = yearCounts(items, 2027);
  const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);
  assert.equal(days[1]![27], 2);
  assert.equal(days.flat().length, 365);
  assert.deepEqual([sum(days.flat()), sum(slots)], [total, total]);
});
