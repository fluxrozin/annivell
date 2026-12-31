// 人物・日付はすべて架空。
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rulesFrom, type Anniversary } from '../anniversaries/index.ts';
import { addDays, civilDate, diffDays, moonOf, seasonOf, type BirthDate, type CivilDate } from '../date/index.ts';
import type { Person } from '../people/index.ts';
import {
  ageGap, gradeGap, ageOn, aroundDay, birthdaysSince, checkContacts, commonGroups, growthMilestones, lunarReturn, nextMemorialService, pairMilestones, personTimeline,
  rareOverlaps, sameThisYear, unluckyYear,
} from './index.ts';

const today = civilDate(2027, 1, 1);
const policy = 'feb28';
const formatDate = ({ year, month, day }: CivilDate) => [year, month, day].map((n) => String(n).padStart(2, '0')).join('-');
const person = (id: string, birth: BirthDate, rest: Partial<Person> = {}): Person =>
  ({ id, birth, name: id, organization: undefined, phoneticName: undefined, nickname: undefined, ...rest });
const event = (id: string, date: CivilDate, rest: Partial<Anniversary> = {}): Anniversary => ({
  id, title: id, note: '', date, endDate: null, countLabel: '', memorial: false, countStartMode: 'zeroBased', notify: true, photo: '', photoFraming: null,
  background: null, personIds: [], favorite: false, tags: [], units: { years: false, months: false, weeks: false },
  ...rulesFrom({ yearly: true, dayInterval: undefined, exactDays: [] }), ...rest,
});

test('当時の年齢。生年不明と、生まれる前を分ける', () => {
  const birth = { year: 2000, month: 5, day: 10 };
  assert.deepEqual([civilDate(2024, 5, 9), civilDate(2024, 5, 10), civilDate(1999, 1, 1)].map((d) => ageOn(birth, d, policy)), [23, 24, 'unborn']);
  assert.equal(ageOn({ month: 5, day: 10 }, today, policy), undefined);
});

test('何度目の誕生日か。当日の誕生日は数えず、生年不明でも数えられる', () => {
  const birth = { month: 1, day: 4 };
  const since = (from: CivilDate) => birthdaysSince(birth, from, today, policy);
  assert.deepEqual(since(civilDate(2023, 6, 1)), { count: 4, daysUntil: 3 });
  assert.deepEqual(since(civilDate(2023, 1, 4)), { count: 4, daysUntil: 3 });
  assert.deepEqual(since(civilDate(2023, 1, 3)), { count: 5, daysUntil: 3 });
  assert.deepEqual(since(civilDate(2026, 12, 31)), { count: 1, daysUntil: 3 });
  assert.equal(since(today), undefined);
});

test('今年の同じ日。同じ曜日か、同じ形の月になる年だけ出す', () => {
  // 2026-07-01 は水曜日。2020-07-01 も水曜日、2025-07-01 は火曜日
  const now = civilDate(2026, 12, 1);
  assert.equal(sameThisYear(civilDate(2020, 7, 1), now, policy)?.weekday, true);
  assert.notEqual(sameThisYear(civilDate(2025, 7, 1), now, policy)?.weekday, true);
  assert.equal(sameThisYear(civilDate(2026, 7, 1), now, policy), undefined);
  // 月の形は19年でほぼ一巡する
  assert.equal(sameThisYear(civilDate(2007, 7, 1), now, policy)?.moon, true);
});

test('月齢と候が重なる次の日。19年以内に見つかり、月齢と候が当日と合う', () => {
  for (const date of [civilDate(2015, 11, 20), civilDate(2020, 2, 29), civilDate(2003, 8, 8)]) {
    const found = lunarReturn(date, today)!;
    assert.ok(diffDays(today, found) >= 0 && found.year <= today.year + 19, formatDate(found));
    assert.equal(seasonOf(found).phase, seasonOf(date).phase);
    const gap = Math.abs(moonOf(found).age - moonOf(date).age);
    assert.ok(Math.min(gap, 29.53 - gap) < 0.5);
  }
  assert.equal(lunarReturn(today, today), undefined);
});

test('学年の差は、4月2日で区切る', () => {
  const april1 = { year: 1990, month: 4, day: 1 };
  const april2 = { year: 1990, month: 4, day: 2 };
  assert.equal(gradeGap(april2, april1), 1); // 1日違いでも、相手が1学年上
  assert.equal(gradeGap(april1, april2), -1);
  assert.equal(gradeGap(april2, { year: 1991, month: 4, day: 1 }), 0); // 約1年違っても同じ学年
  assert.equal(gradeGap(april2, { year: 1987, month: 12, day: 1 }), 3);
  assert.equal(gradeGap(april1, { month: 1, day: 1 }), undefined);
});

test('自分との年の差', () => {
  const me = { year: 1990, month: 4, day: 10 };
  assert.deepEqual(ageGap(me, { year: 1993, month: 6, day: 10 }, policy), { older: false, years: 3, months: 2, ageThen: 3 });
  assert.deepEqual(ageGap(me, { year: 1960, month: 4, day: 11 }, policy), { older: true, years: 29, months: 11, ageThen: 29 });
  assert.equal(ageGap(me, me, policy)?.older, undefined);
  assert.equal(ageGap(me, { month: 1, day: 1 }, policy), undefined);
});

test('2人の節目', () => {
  const [a, b] = [{ year: 1990, month: 3, day: 1 }, { year: 2000, month: 3, day: 11 }];
  const { ageSum, daySum, double, middle } = pairMilestones(a, b, today, policy);
  // 2027-01-01 は36＋26＝62歳。2030-03-11 に 40＋30＝70 になる
  assert.deepEqual(ageSum && [ageSum.amount, formatDate(ageSum.date)], [70, '2030-03-11']);
  const born = [civilDate(1990, 3, 1), civilDate(2000, 3, 11)] as const;
  const total = (date: CivilDate) => diffDays(born[0], date) + diffDays(born[1], date);
  assert.ok(daySum && daySum.amount % 10_000 === 0 && total(daySum.date) >= daySum.amount && total(addDays(daySum.date, -1)) < daySum.amount);
  assert.ok(double && diffDays(born[0], double.date) === 2 * diffDays(born[1], double.date) && double.daysUntil < 0);
  assert.equal(middle && formatDate(middle.date), '2027-03-06');
  // 年をまたぐ方が近ければ、そちらの真ん中
  assert.equal(formatDate(pairMilestones({ month: 12, day: 28 }, { month: 1, day: 7 }, today, policy).middle!.date), '2027-01-02');
  const unknown = pairMilestones({ month: 1, day: 1 }, b, today, policy);
  assert.deepEqual([unknown.ageSum, unknown.daySum, unknown.double], [undefined, undefined, undefined]);
  assert.equal(pairMilestones(a, a, today, policy).middle, undefined);
  assert.equal(pairMilestones(a, a, today, policy).double, undefined);
});

test('成長の節目と厄年', () => {
  const dates = (born: CivilDate) => Object.fromEntries(growthMilestones(born, policy).map((m) => [`${m.kind}${m.age ?? ''}`, formatDate(m.date)]));
  const april2 = dates(civilDate(2020, 4, 2));
  assert.deepEqual([april2['shichigosan3'], april2['elementary'], april2['juniorHigh'], april2['adult18']], ['2023-11-15', '2027-04-01', '2033-04-01', '2038-04-02']);
  assert.equal(dates(civilDate(2020, 4, 1))['elementary'], '2026-04-01');
  // 数え42歳の本厄は、1986年生まれなら2027年
  assert.deepEqual(unluckyYear(civilDate(1986, 5, 1), today, 'men'), { age: 42, year: 2027 });
  assert.deepEqual(unluckyYear(civilDate(1985, 5, 1), today, 'men'), { age: 42, year: 2026 }, '後厄の年まで出す');
  assert.deepEqual(unluckyYear(civilDate(1984, 5, 1), today, 'men'), { age: 61, year: 2044 });
  assert.equal(unluckyYear(civilDate(1950, 5, 1), today, 'women'), undefined);
});

test('年回忌。三回忌は2年後', () => {
  const next = (date: CivilDate) => nextMemorialService(date, today, policy);
  assert.deepEqual(next(civilDate(2025, 3, 1)), { name: '三回忌', date: civilDate(2027, 3, 1), daysUntil: 59 });
  assert.equal(next(civilDate(2026, 1, 1))?.name, '一周忌');
  assert.equal(next(civilDate(2015, 1, 1))?.name, '十三回忌');
  assert.equal(next(civilDate(1970, 1, 1)), undefined);
});

test('人物の時系列。過ぎた節目と、次の節目を古い順に並べる', () => {
  const items = personTimeline({ year: 1960, month: 1, day: 5 }, [event('e', civilDate(2020, 1, 3)), event('done', civilDate(2010, 1, 1), { endDate: civilDate(2012, 1, 1) })], today, {
    policy, longevity: true, growth: false,
  });
  assert.equal(items[0]?.kind, 'born');
  assert.deepEqual(items.map((i) => i.daysUntil), [...items.map((i) => i.daysUntil)].sort((a, b) => a - b));
  assert.deepEqual(items.filter((i) => i.kind === 'longevity').map((i) => [i.name, i.age]), [['還暦', 60], ['古希', 70]]);
  assert.deepEqual(items.filter((i) => i.daysUntil >= 0).map((i) => i.key).slice(0, 2), ['target-e', 'birthday']);
  assert.ok(items.some((i) => i.key === 'end-done') && !items.some((i) => i.key === 'target-done'));
  assert.deepEqual(personTimeline({ month: 1, day: 5 }, [], today, { policy, longevity: true, growth: true }).map((i) => i.key), ['birthday']);
});

test('珍しい重なり。同じ人の1,000日ごとか、10,000日ごとの節目に限る', () => {
  // 誕生日の365.25日×… に合う例を、日付から逆算して作る
  const date = civilDate(2028, 6, 15);
  const tenThousand = person('great', { ...addDays(date, -10_000) });
  const other = person('other', { month: 6, day: 15 });
  const great = rareOverlaps([tenThousand, other], [], today, policy).filter((o) => diffDays(o.date, date) === 0);
  assert.deepEqual(great.map((o) => o.items.map((i) => i.kind).sort()), [['birthday', 'personDays']]);
  const thousand = person('small', { ...addDays(date, -9000) });
  assert.deepEqual(rareOverlaps([thousand, other], [], today, policy).filter((o) => diffDays(o.date, date) === 0), [], '別の人の1,000日ごとは出さない');
  const linked = event('linked', civilDate(2020, 6, 15), { personIds: ['small'] });
  const find = (e: Anniversary) => rareOverlaps([thousand, other], [e], today, policy).filter((o) => diffDays(o.date, date) === 0);
  assert.deepEqual(find(linked)[0]?.items.map((i) => i.kind).sort(), ['eventYear', 'personDays'], '関係のない誕生日は並べない');
  assert.deepEqual(find({ ...linked, memorial: true }), []);
  assert.deepEqual(find({ ...linked, endDate: civilDate(2027, 1, 1) }), []);
});

test('選んだ日の前後3日の節目。過ぎた日も調べられ、まだ生まれていない人は出さない', () => {
  const day = civilDate(2020, 6, 15);
  const people = [person('in', { year: 2000, month: 6, day: 18 }), person('out', { month: 6, day: 19 }), person('later', { year: 2021, month: 6, day: 15 })];
  const events = [event('e', civilDate(2018, 6, 12)), event('future', civilDate(2022, 6, 15))];
  assert.deepEqual(aroundDay(people, events, day, policy).map((i) => [i.kind, i.offset]), [['event', -3], ['birthday', 3]]);
});

test('共通点は、2人以上の集まりだけ。干支と学年は生年のある人だけ', () => {
  const people = [
    person('a', { year: 1990, month: 4, day: 1 }), person('b', { year: 1989, month: 4, day: 2 }), person('c', { month: 4, day: 1 }), person('d', { year: 2002, month: 12, day: 1 }),
  ];
  const groups = (kind: Parameters<typeof commonGroups>[1]) => commonGroups(people, kind).map((g) => [g.key, g.people.map((p) => p.id)]);
  assert.deepEqual(groups('birthday'), [[401, ['a', 'c']]]);
  assert.deepEqual(groups('grade'), [[1989, ['a', 'b']]]);
  assert.deepEqual(groups('branch'), [[6, ['a', 'd']]]);
  assert.deepEqual(groups('sign'), [[3, ['a', 'b', 'c']]]);
});

test('連絡先の点検。空白や全半角の違いだけの同じ名前をまとめる', () => {
  const { noYear, duplicates } = checkContacts([
    person('1', { month: 1, day: 1 }, { name: '架空 花' }), person('2', { year: 2000, month: 1, day: 1 }, { name: '架空　花' }), person('3', { year: 2000, month: 1, day: 1 }, { name: undefined }),
    person('4', { year: 2000, month: 1, day: 1 }, { name: undefined }),
  ]);
  assert.deepEqual(noYear.map((p) => p.id), ['1']);
  assert.deepEqual(duplicates.map((d) => d.map((p) => p.id)), [['1', '2']]);
});
