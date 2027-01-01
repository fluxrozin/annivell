import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rulesFrom, type Anniversary, type TargetChoice } from '../domain/anniversaries/index.ts';
import { addDays, civilDate, type BirthDate, type CivilDate } from '../domain/date/index.ts';
import { bigMilestones, MAX_SCHEDULED, planNotices, type NoticePlanInput } from '../domain/notifications/index.ts';
import type { Person } from '../domain/people/index.ts';
import { STRINGS } from '../i18n/strings.ts';
import { toNotification, type PlannedNotification } from './content.ts';
import { createSync, keyOf, type Scheduler } from './sync.ts';

const from = civilDate(2026, 12, 30);
const person = (id: string, birth: BirthDate): Person =>
  ({ id, name: id, organization: undefined, phoneticName: undefined, nickname: undefined, birth });
const event = (id: string, date: CivilDate, targets: Partial<TargetChoice> = {}, extra: Partial<Anniversary> = {}): Anniversary => ({
  id, title: id, note: '', date, endDate: null, countLabel: '', memorial: false, countStartMode: 'zeroBased', notify: true, photo: '', photoFraming: null, background: null, personIds: [], favorite: false, tags: [],
  units: { years: false, months: false, weeks: false },
  ...rulesFrom({ yearly: false, dayInterval: undefined, exactDays: [], ...targets }), ...extra,
});
const plan = (input: Partial<NoticePlanInput>) => planNotices({
  people: [], anniversaries: [], birthdayLeadDays: [1, 0], anniversaryLeadDays: [1, 0], from, leapDayPolicy: 'feb28', ...input,
});
const days = (input: Partial<NoticePlanInput>) =>
  plan(input).map(({ date, notices }) => `${date.year}-${date.month}-${date.day} ${notices.map((n) => n.daysUntil).join()}`);
const notify = (input: Partial<NoticePlanInput>, language: 'ja' | 'en' = 'ja', preferNickname = false) =>
  plan(input).map((notice) => toNotification(notice, { s: STRINGS[language], minutes: 570, preferNickname, hideNames: false, japaneseCustoms: language === 'ja' }));

test('誕生日の前日と当日を、年をまたいで2年先まで予定する', () => {
  assert.deepEqual(days({ people: [person('a', { month: 1, day: 1 })] }),
    ['2026-12-31 1', '2027-1-1 0', '2027-12-31 1', '2028-1-1 0']);
  // 今日が誕生日なら当日だけ。過ぎた前日の分は出さない
  assert.deepEqual(days({ people: [person('a', { month: 12, day: 30 })] }).slice(0, 2), ['2026-12-30 0', '2027-12-29 1']);
  assert.deepEqual(days({ people: [person('a', { month: 1, day: 6 })], birthdayLeadDays: [7] })[0], '2026-12-30 7');
});

test('平年の2月29日は、設定した日に知らせる', () => {
  const people = [person('a', { month: 2, day: 29 })];
  assert.equal(days({ people, birthdayLeadDays: [0] })[0], '2027-2-28 0');
  assert.equal(days({ people, birthdayLeadDays: [0], leapDayPolicy: 'mar1' })[0], '2027-3-1 0');
});

test('記念日は、これから来る日と節目を知らせる。節目のない過去の日は知らせない', () => {
  assert.deepEqual(days({ anniversaries: [event('trip', civilDate(2027, 1, 16))] }),
    ['2027-1-15 1', '2027-1-16 0']);
  assert.deepEqual(days({ anniversaries: [event('past', civilDate(2020, 1, 1))] }), []);
  assert.deepEqual(days({ anniversaries: [event('x', from, { exactDays: [100] })], anniversaryLeadDays: [0] }), ['2026-12-30 0', '2027-4-9 0']);
});

test('知らせる日を選んでいなければ、予定しない', () => {
  assert.deepEqual(plan({ people: [person('a', { month: 1, day: 1 })], birthdayLeadDays: [] }), []);
});

test('上限を超える分は、近い日を優先する', () => {
  const result = plan({ anniversaries: [event('daily', from, { dayInterval: 1 })], people: [person('a', { month: 1, day: 1 })] });
  assert.equal(result.length, MAX_SCHEDULED);
  assert.deepEqual(result[0]?.date, from);
  assert.deepEqual(result.at(-1)?.date, civilDate(2027, 3, 3));
});

test('予約しきれないときだけ、最後の3件でアプリを開くよう知らせる', () => {
  const daily = { anniversaries: [event('daily', from, { dayInterval: 1 })], anniversaryLeadDays: [0] as const };
  const reminded = (input: Partial<NoticePlanInput>) => plan(input).flatMap(({ refillSoon }, i) => (refillSoon ? [i] : []));
  assert.deepEqual(reminded(daily), [61, 62, 63]);
  assert.deepEqual(notify(daily).map(({ body }) => body.endsWith(`\n${STRINGS.ja.refillSoon}`)).lastIndexOf(false), 60);
  assert.deepEqual(reminded({ people: [person('a', { month: 1, day: 1 })] }), []);
  // ちょうど上限までなら、予約しきれている
  const exact = (count: number) => ({ anniversaries: [event('x', from, { exactDays: Array.from({ length: count - 1 }, (_, i) => i + 1) })], anniversaryLeadDays: [0] as const });
  assert.deepEqual([plan(exact(64)).length, reminded(exact(64))], [64, []]);
  assert.deepEqual(reminded(exact(65)), [61, 62, 63]);
});

test('1件だけの通知は、名前と内容を書き、詳細を開く', () => {
  const people = [person('ABC:ABPerson/1', { year: 1990, month: 12, day: 30 })];
  assert.deepEqual(notify({ people })[0], {
    id: 'day-2026-12-30', date: from, hour: 9, minute: 30,
    title: 'ABC:ABPerson/1', body: '今日 · 誕生日 · 36歳になる', path: '/person/ABC%3AABPerson%2F1', reserved: false,
  });
  assert.equal(notify({ people }, 'en')[0]?.body, 'Today · Birthday · Turns 36');
  const both = notify({ anniversaries: [event('x', civilDate(2025, 12, 31), { yearly: true, dayInterval: 365 })] })[0];
  assert.deepEqual([both?.title, both?.body, both?.path], ['x', '明日 · 1周年 · 365日', '/anniversaries/x']);
});

test('同じ日の通知は1件にまとめ、一覧を開く', () => {
  const twins = [person('b', { month: 12, day: 30 }), person('a', { month: 12, day: 30 })];
  const trip = event('trip', civilDate(2026, 12, 31));
  const first = (input: Partial<NoticePlanInput>) => { const { title, body, path } = notify(input)[0]!; return [title, body, path]; };
  assert.deepEqual(first({ people: twins }), ['今日は2人の誕生日です', 'a: 今日 · 誕生日\nb: 今日 · 誕生日', '/']);
  assert.deepEqual(first({ people: twins, anniversaries: [trip] }),
    ['誕生日2件 · 記念日1件', 'a: 今日 · 誕生日\nb: 今日 · 誕生日\ntrip: 明日', '/calendar?view=upcoming']);
  assert.deepEqual(first({ anniversaries: [trip, { ...trip, id: 'x' }] }), ['記念日2件', 'trip: 明日\ntrip: 明日', '/anniversaries']);
  const many = Array.from({ length: 10 }, (_, i) => person(`p${i}`, { month: 12, day: 30 }));
  assert.equal(String(first({ people: many })[1]).split('\n').at(-1), 'ほか2件');
});

const note = (id: string, title = id): PlannedNotification =>
  ({ id, date: from, hour: 9, minute: 0, title, body: '', path: '/', reserved: false });

function fakeScheduler(max = 64) {
  const pending = new Map<string, string>();
  const log: string[] = [];
  const scheduler: Scheduler = {
    scheduled: async () => [...pending].map(([id, key]) => ({ id, key })),
    schedule: async ({ id }, key) => {
      await Promise.resolve();
      log.push(`+${id}`);
      pending.set(id, key);
      assert.ok(pending.size <= max, 'over the limit');
    },
    cancel: async (id) => { log.push(`-${id}`); pending.delete(id); },
  };
  return { scheduler, pending, log };
}

test('予約は、変わったものだけを取り消し・予約し直す', async () => {
  const { scheduler, pending, log } = fakeScheduler(2);
  const sync = createSync(scheduler);
  await sync([note('a'), note('b')]);
  await sync([note('a'), note('b')]);
  assert.deepEqual(log.splice(0), ['+a', '+b']);
  await sync([note('b', '変更'), note('c')]);
  assert.deepEqual(log.splice(0), ['-a', '+b', '+c']);
  assert.equal(pending.get('b'), keyOf(note('b', '変更')));
  await sync([]);
  assert.equal(pending.size, 0);
});

test('続けて変えたときは、最後の内容になる。失敗しても次は行う', async () => {
  const { scheduler, pending } = fakeScheduler();
  const sync = createSync(scheduler);
  await Promise.all([sync([note('a'), note('b')]), sync([note('c')]), sync([note('d')])]);
  assert.deepEqual([...pending.keys()], ['d']);

  let fail = true;
  const flaky = createSync({ ...scheduler, scheduled: async () => { if (fail) throw new Error('x'); return scheduler.scheduled(); } });
  await assert.rejects(flaky([note('e')]));
  fail = false;
  await flaky([note('e')]);
  assert.deepEqual([...pending.keys()], ['e']);
});

test('ニックネームを優先すると、登録のある人だけ通知の名前が変わる', () => {
  const birth = { month: 12, day: 30 };
  const titles = (people: Person[], prefer: boolean) => notify({ people, birthdayLeadDays: [0] }, 'ja', prefer)[0]?.title;
  const nicknamed = { ...person('架空 太郎', birth), nickname: 'たろちゃん' };
  assert.equal(titles([nicknamed], true), 'たろちゃん');
  assert.equal(titles([nicknamed], false), '架空 太郎');
  assert.equal(titles([person('架空 花子', birth)], true), '架空 花子');
});

const milestones = (input: Partial<NonNullable<NoticePlanInput['milestones']>>): Pick<NoticePlanInput, 'milestones'> =>
  ({ milestones: { people: [], events: [], longevity: true, ...input } });
/** 知らせる日ごとの「種類と残り日数」 */
const kinds = (input: Partial<NoticePlanInput>) => plan(input).map(({ notices }) => notices.map((n) => `${n.kind}${n.daysUntil}`).join());

test('大きな節目：10,000日と長寿のお祝い、記念日の10年ごとと25周年。命日と小さな節目は含めない', () => {
  const to = civilDate(2028, 12, 30);
  const born = (id: string, date: CivilDate) => person(id, date);
  const keys = (events: readonly Anniversary[], people: readonly Person[] = [], longevity = true) =>
    bigMilestones(people, events, from, to, { policy: 'feb28', longevity }).map(({ key }) => key);
  const yearly = (id: string, year: number, extra: Partial<Anniversary> = {}) => event(id, civilDate(year, 6, 1), { yearly: true, dayInterval: 100 }, extra);
  assert.deepEqual(keys([yearly('a', 2017), yearly('b', 2002), yearly('c', 2016), yearly('d', 2017, { memorial: true })]), ['event:a:year-10', 'event:b:year-25']);
  const people = [born('days', addDays(from, 5 - 10_000)), born('age', civilDate(1967, 3, 1)), person('unknown', { month: 1, day: 1 })];
  assert.deepEqual(keys([], people), ['person:days:days-10000', 'person:age:age-60']);
  assert.deepEqual(keys([], people, false), ['person:days:days-10000']);
});

test('大きな節目は前日と当日。誕生日や記念日として知らせる分は、二重にしない', () => {
  const sixty = person('p', { year: 1967, month: 3, day: 1 });
  assert.deepEqual(kinds(milestones({ people: [sixty] })), ['milestone1', 'milestone0']);
  assert.deepEqual(kinds({ people: [sixty], birthdayLeadDays: [0], ...milestones({ people: [sixty] }) }), ['milestone1', 'birthday0', 'birthday0']);
  // 7日前だけを選んでいても、前日と当日は知らせる。
  assert.deepEqual(kinds({ people: [sixty], birthdayLeadDays: [7], ...milestones({ people: [sixty] }) }).slice(0, 3), ['birthday7', 'milestone1', 'milestone0']);
  const ten = event('x', civilDate(2017, 3, 1), { yearly: true });
  assert.deepEqual(kinds({ anniversaries: [ten], anniversaryLeadDays: [7], ...milestones({ events: [ten] }) }).slice(0, 3), ['anniversary7', 'milestone1', 'milestone0']);
  const day = notify({ people: [sixty], birthdayLeadDays: [0], ...milestones({ people: [sixty] }) });
  assert.deepEqual(day.slice(0, 2).map(({ body }) => body), ['明日 · 還暦', '今日 · 誕生日 · 60歳になる · 還暦']);
});

test('大きな節目を押すと、1件なら人物、ほかの知らせと混ざれば、すべてが並ぶ近日を開く', () => {
  const old = person('p', addDays(from, -10_000));
  const paths = (input: Partial<NoticePlanInput>) => notify({ birthdayLeadDays: [0], ...input }).filter(({ id }) => id === 'day-2026-12-30').map(({ body, path }) => [body, path]);
  assert.deepEqual(paths(milestones({ people: [old] })), [['今日 · 生まれて10,000日', '/person/p']]);
  const birthday = person('b', { month: 12, day: 30 });
  assert.equal(paths({ people: [birthday], ...milestones({ people: [old] }) })[0]?.[1], '/calendar?view=upcoming');
  assert.equal(paths(milestones({ people: [old, { ...old, id: 'q' }] }))[0]?.[1], '/settings/milestones');
  assert.equal(paths({ people: [birthday], ...milestones({ events: [event('x', civilDate(2016, 12, 30), { yearly: true })] }) })[0]?.[1], '/calendar?view=upcoming');
});

test('枠の優先順位：近い日を途切れなく予約し、足りなければ8件までを先の大きな節目に回す', () => {
  const daily = { anniversaries: [event('daily', from, { dayInterval: 1 })], anniversaryLeadDays: [0] as const };
  const later = (count: number) => Array.from({ length: count }, (_, i) => person(`p${i}`, addDays(from, 200 + i * 10 - 10_000)));
  const layout = (count: number) => {
    const result = plan({ ...daily, ...milestones({ people: later(count) }) });
    const near = result.filter(({ reserved }) => !reserved);
    near.forEach(({ date }, i) => assert.deepEqual(date, addDays(from, i), '途切れない'));
    assert.equal(result.length, MAX_SCHEDULED);
    assert.ok(result.slice(near.length).every(({ notices }) => notices.some((n) => n.kind === 'milestone')));
    assert.deepEqual(result.flatMap(({ refillSoon }, i) => (refillSoon ? [i] : [])), Array.from({ length: result.length - near.length + 3 }, (_, i) => near.length - 3 + i));
    return near.length;
  };
  // 1人につき前日と当日の2件
  assert.deepEqual([0, 1, 3, 4, 20].map(layout), [64, 62, 58, 56, 56]);
  // 収まるときは、取り置かない
  assert.ok(plan(milestones({ people: later(20) })).every(({ reserved, refillSoon }) => !reserved && !refillSoon));
});

test('名前を伏せると、名前、題名、年齢がどこにも出ない', () => {
  const people = [person('花子', { year: 1990, month: 12, day: 30 }), person('太郎', { year: 1967, month: 12, day: 31 })];
  const input = { people, anniversaries: [event('結婚', civilDate(2016, 12, 31), { yearly: true })], ...milestones({ people: [person('次郎', addDays(from, -10_000))] }) };
  const hidden = plan(input).map((notice) => toNotification(notice, { s: STRINGS.ja, minutes: 570, preferNickname: false, hideNames: true, japaneseCustoms: true }));
  assert.equal(hidden[0]?.body, '今日 · 誕生日1件 · 大きな節目1件\n明日 · 誕生日1件 · 記念日1件');
  for (const { title, body } of hidden) assert.doesNotMatch(title + body, /花子|太郎|次郎|結婚|歳|周年|10,000|還暦/);
});
