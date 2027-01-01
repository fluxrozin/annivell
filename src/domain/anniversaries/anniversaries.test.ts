import assert from 'node:assert/strict';
import { test } from 'node:test';

import { civilDate, nextOccurrences, nextTarget, type CivilDate } from '../date/index.ts';
import {
  anniversariesOf, countOf, draftOf, elapsedSections, filterAnniversaries, newDraft, parseDraft, parseExactDays, recordYears, rulesFrom, targetsOf, upcomingSections, withNewDate,
  type Anniversary, type AnniversaryFilter, type Draft, type TargetChoice,
} from './index.ts';

const today = civilDate(2026, 12, 30);

const event = (id: string, date: CivilDate, extra: Partial<Anniversary> = {}, targets: Partial<TargetChoice> = {}): Anniversary => ({
  id, title: id, note: '', date, endDate: null, countLabel: '', memorial: false, countStartMode: 'zeroBased', notify: true, photo: '', photoFraming: null, background: null, personIds: [], favorite: false, tags: [],
  units: { years: false, months: false, weeks: false },
  ...rulesFrom({ yearly: false, dayInterval: undefined, exactDays: [], ...targets }), ...extra,
});
const ids = (events: readonly { id: string }[]) => events.map((e) => e.id);

const units = (...on: (keyof Anniversary['units'])[]) =>
  ({ years: on.includes('years'), months: on.includes('months'), weeks: on.includes('weeks') });

test('選んだ単位で数える。当日を含む設定は、日数だけの表示に効く', () => {
  const count = (...on: Parameters<typeof units>) =>
    countOf({ date: civilDate(2015, 11, 20), endDate: null, countStartMode: 'oneBased', units: units(...on) }, today, 'feb28');
  assert.deepEqual(count(), { kind: 'ordinal', day: 4059 });
  assert.deepEqual(count('years', 'months'), { kind: 'span', years: 11, months: 1, weeks: 0, days: 10 });
  assert.deepEqual(count('weeks'), { kind: 'span', years: 0, months: 0, weeks: 579, days: 5 });
});

test('まだ来ていない日は、選んだ単位によらず残り日数', () => {
  for (const chosen of [units(), units('years', 'months', 'weeks')]) {
    assert.deepEqual(countOf({ date: civilDate(2027, 1, 1), endDate: null, countStartMode: 'oneBased', units: chosen }, today, 'feb28'), { kind: 'until', days: 2 });
  }
});

test('節目の設定は、規則に直して戻しても変わらない', () => {
  const choice = { yearly: true, monthly: true, dayInterval: 500, exactDays: [777, 1111] };
  assert.deepEqual(targetsOf(rulesFrom(choice)), choice);
  assert.deepEqual(targetsOf(rulesFrom({ ...choice, exactDays: [1111, 777, 777] })), choice);
  const { recurrenceRules, milestoneRules } = rulesFrom(choice);
  assert.deepEqual([...recurrenceRules, ...milestoneRules].map((r) => r.ruleId), ['year-1', 'month-1', 'every-500', 'day-777', 'day-1111']);
});

test('経過の一覧：日数順に並べ、未来の日は分けて近い順にする', () => {
  const events = [
    event('new', civilDate(2026, 12, 1)), event('old', civilDate(2010, 1, 1)), event('today', today),
    event('far', civilDate(2028, 1, 1)), event('near', civilDate(2026, 12, 31)),
  ];
  const sections = (order: 'asc' | 'desc') => {
    const { elapsed, future } = elapsedSections(events, today, { order, query: '' });
    return [ids(elapsed), ids(future)];
  };
  assert.deepEqual(sections('desc'), [['old', 'new', 'today'], ['near', 'far']]);
  assert.deepEqual(sections('asc'), [['today', 'new', 'old'], ['near', 'far']]);
});

test('検索：題名とメモを対象に、かなや全半角の違いを吸収する', () => {
  const events = [event('a', today, { title: 'はじめての撮影' }), event('b', today, { note: 'ｶﾌｪ' }), event('c', today)];
  const find = (query: string) => ids(elapsedSections(events, today, { order: 'desc', query }).elapsed);
  assert.deepEqual(find('ハジメテ'), ['a']);
  assert.deepEqual(find('かふぇ'), ['b']);
  assert.deepEqual(find('なし'), []);
});

test('検索：関連付けた人物の名前でも見つかる。題名の語と組み合わせられる', () => {
  const events = [event('a', today, { title: '旅行', personIds: ['p', 'gone'] }), event('b', today, { title: '旅行' })];
  const names = new Map([['p', ['架空 花', 'カクウ ハナ', undefined]]]);
  const find = (query: string) => [
    ids(elapsedSections(events, today, { order: 'desc', query, names }).elapsed), ids(elapsedSections(events, today, { order: 'desc', query }).elapsed),
  ];
  assert.deepEqual(find('かくう'), [['a'], []]);
  assert.deepEqual(find('旅行 架空花'), [['a'], []]);
});

test('人物の記念日：その人の分だけを、日付の古い順に出す', () => {
  const events = [
    event('new', today, { personIds: ['p'] }), event('other', today, { personIds: ['q'] }),
    event('none', today), event('old', civilDate(2010, 1, 1), { personIds: ['p'] }),
  ];
  assert.deepEqual(ids(anniversariesOf(events, 'p')), ['old', 'new']);
  assert.deepEqual(anniversariesOf(events, ''), []);
});

test('絞り込み：選んだ条件すべてに合うものだけを残す', () => {
  const events = [
    event('a', today, { favorite: true, tags: ['旅行'], personIds: ['p'] }), event('b', today, { tags: ['旅行'] }), event('c', today, { favorite: true }),
  ];
  const filtered = (filter: AnniversaryFilter) => ids(filterAnniversaries(events, filter));
  assert.deepEqual(filtered({}), ['a', 'b', 'c']);
  assert.deepEqual(filtered({ favorite: true }), ['a', 'c']);
  assert.deepEqual(filtered({ tag: '旅行' }), ['a', 'b']);
  assert.deepEqual(filtered({ favorite: true, tag: '旅行', personId: 'p' }), ['a']);
});

test('下書き：入力途中のタグも保存する', () => {
  const parsed = parseDraft({ ...draft, tags: ['Trip'], newTag: 'trip、家族' });
  assert.ok('content' in parsed);
  assert.deepEqual([...parsed.content.tags].sort(), ['Trip', '家族']);
});

const upcoming = { range: 'year', order: 'asc', query: '', leapDayPolicy: 'feb28' } as const;

test('近日の一覧：次に来る日ごとに1件。過ぎた予定日は出さず、来年より先の予定も「すべて」なら出す', () => {
  const events = [
    event('yearly', civilDate(2015, 11, 20), {}, { yearly: true }),
    event('days', civilDate(2015, 11, 20), {}, { yearly: true, dayInterval: 100 }),
    event('past', civilDate(2026, 12, 29)),
    event('trip', civilDate(2028, 5, 1)),
    event('today', today),
  ];
  const rows = (options: Partial<Parameters<typeof upcomingSections>[2]> = {}) =>
    upcomingSections(events, today, { ...upcoming, ...options }).flatMap((s) => s.data.map((i) => [i.event.id, i.next.daysUntil]));
  assert.deepEqual(rows(), [['today', 0], ['days', 42], ['yearly', 325], ['trip', 488]]);
  assert.deepEqual(rows({ order: 'desc' }).map(([id]) => id), ['trip', 'yearly', 'days', 'today']);
  assert.deepEqual(rows({ range: 'days30' }).map(([id]) => id), ['today']);
  assert.deepEqual(upcomingSections(events, today, upcoming).map((s) => s.key), ['2026-12', '2027-2', '2027-11', '2028-5']);
});

test('同じ日の周年と日数節目は1件にまとめ、両方の意味を残す', () => {
  const both = event('x', civilDate(2025, 12, 30), {}, { yearly: true, dayInterval: 365 });
  assert.deepEqual(nextTarget(both, today)?.occurrences.map((o) => o.kind), ['recurrence', 'milestone']);
});

const draft: Draft = { ...newDraft(today), title: '  はじめての旅行 ' };

test('「100日ごと」と好きな日数の100日は、1件にまとめる', () => {
  const amounts = (from: CivilDate) => nextOccurrences(event('x', today, {}, { dayInterval: 100, exactDays: [100, 300] }), from)
    .map((o) => (o.kind === 'milestone' ? o.amount : o.kind));
  assert.deepEqual(amounts(today), ['eventDate', 100, 300]);
  assert.deepEqual(amounts(civilDate(2027, 4, 10)), [200, 300]);
});

test('好きな日数は、桁区切りのカンマを1つの日数として読み、ほかのカンマは区切りとして読む', () => {
  for (const [text, days] of [
    ['1,234', [1234]], ['1，０００', [1000]], ['10,000', [10_000]], ['1,000、10,000', [1000, 10_000]], ['1,000, 777', [1000, 777]],
    ['777,1111', [777, 1111]], ['100,200', [100, 200]], ['1, 300', [1, 300]], ['1,100,365', [1, 100, 365]],
  ] as const) assert.deepEqual(parseExactDays(text), days, text);
  assert.deepEqual(parseExactDays('777、１１１１ x'), [777, 1111, undefined]);
  assert.deepEqual(parseExactDays(' '), []);
});

test('下書き：題名と日付だけで保存でき、日付に応じた節目が付く', () => {
  const parsed = parseDraft(draft);
  assert.ok('content' in parsed);
  assert.equal(parsed.content.title, 'はじめての旅行');
  assert.deepEqual(targetsOf(parsed.content), { yearly: true, monthly: false, dayInterval: 100, exactDays: [] });
});

test('下書き：全角の数字や読点を受け付け、誤った欄を知らせる', () => {
  const parsed = parseDraft({ ...draft, dayInterval: '１０００', exactDays: '1111、 777,777' });
  assert.ok('content' in parsed);
  assert.deepEqual(targetsOf(parsed.content), { yearly: true, monthly: false, dayInterval: 1000, exactDays: [777, 1111] });
  assert.deepEqual(
    parseDraft({ ...draft, title: ' ', dayInterval: '0', exactDays: '100, x' }), { errors: ['title', 'dayInterval', 'exactDays'] },
  );
  for (const dayInterval of ['-1', '1.5', '9999999', 'abc']) assert.deepEqual(parseDraft({ ...draft, dayInterval }), { errors: ['dayInterval'] });
});

test('下書き：未来の日付にすると節目を外し、戻すと付ける。手を加えた節目は変えない', () => {
  const tomorrow = civilDate(2026, 12, 31);
  const future = withNewDate(draft, tomorrow, today);
  assert.deepEqual([future.yearly, future.dayInterval], [false, '']);
  assert.deepEqual(withNewDate(future, today, today), draft);
  assert.equal(withNewDate({ ...draft, dayInterval: '500' }, tomorrow, today).dayInterval, '500');
  assert.equal(withNewDate({ ...future, yearly: true }, today, today).dayInterval, '');
});

test('下書き：保存した内容を開いて、そのまま保存しても変わらない', () => {
  const { id: _, ...content } = event('x', civilDate(2020, 2, 29), { note: 'メモ', countStartMode: 'oneBased', units: units('years', 'weeks'), photo: 'x.jpg', photoFraming: { aspect: 1, x: 0.5, y: 0.5, zoom: 2, rotation: 90 }, background: 'mint', personIds: ['p'], favorite: true, tags: ['a', 'b'] }, { yearly: true, exactDays: [777] });
  assert.deepEqual(parseDraft(draftOf(content)), { content });
});

test('終了日：過ぎたらその日までを数え、後の節目は出さない。当日までは続ける', () => {
  const date = civilDate(2025, 12, 30);
  const ended = event('e', date, { endDate: civilDate(2026, 12, 20) }, { yearly: true, dayInterval: 100 });
  assert.deepEqual(countOf(ended, today, 'feb28'), { kind: 'elapsed', days: 355 });
  assert.deepEqual(nextOccurrences(ended, today), []);
  const lastDay = { ...ended, endDate: today };
  assert.deepEqual(countOf(lastDay, today, 'feb28'), { kind: 'elapsed', days: 365 });
  assert.deepEqual(nextOccurrences(lastDay, today).map((o) => [o.kind, o.daysUntil]), [['recurrence', 0]]);
  const draft = { ...newDraft(today), title: 'x', endDate: civilDate(2026, 12, 29) };
  assert.deepEqual(parseDraft(draft), { errors: ['endDate'] });
});

test('毎月と毎年が重なる日は、周年だけを出す', () => {
  const both = event('e', civilDate(2025, 12, 31), {}, { yearly: true, monthly: true });
  assert.deepEqual(nextOccurrences(both, today).map((o) => o.kind === 'recurrence' && o.unit), ['year']);
  const next = nextOccurrences({ ...both, date: civilDate(2026, 11, 30) }, today);
  assert.deepEqual(next.map((o) => o.kind === 'recurrence' && [o.unit, o.amount, o.daysUntil]), [['month', 1, 0], ['year', 1, 335]]);
});

test('記録を付けられる年：始まりの年から今年まで。記録のある年は除き、編集中の年は残す', () => {
  assert.deepEqual(recordYears([2025], 2023, 2026), [2026, 2024, 2023]);
  assert.deepEqual(recordYears([2025, 2024], 2023, 2026, 2025), [2026, 2025, 2023]);
  assert.deepEqual(recordYears([2026], 2026, 2026), []);
  assert.deepEqual(recordYears([], 2030, 2026), [2026], 'これから来る記念日は今年だけ');
  assert.deepEqual(recordYears([2010], 2020, 2021, 2010), [2021, 2020, 2010], '範囲の外の年も、編集中なら残す');
  assert.deepEqual([recordYears([], undefined, 2026).length, recordYears([], undefined, 2026).at(-1)], [101, 1926]);
});
