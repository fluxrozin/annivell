import assert from 'node:assert/strict';
import { test } from 'node:test';

import { civilDate, nextTarget, type CivilDate } from '../date/index.ts';
import {
  countOf, defaultCountKind, draftOf, elapsedSections, newDraft, parseDraft, rulesFrom, targetsOf, upcomingSections, withKind,
  type Anniversary, type Draft, type TargetChoice,
} from './index.ts';

const today = civilDate(2026, 12, 30);

const event = (id: string, date: CivilDate, extra: Partial<Anniversary> = {}, targets: Partial<TargetChoice> = {}): Anniversary => ({
  id, title: id, note: '', date, countKind: 'ongoing', countStartMode: 'zeroBased', displayFormat: 'days', notify: true,
  ...rulesFrom({ yearly: false, dayInterval: undefined, exactDays: [], ...targets }), ...extra,
});
const ids = (events: readonly { id: string }[]) => events.map((e) => e.id);

test('表示形式ごとの数え方。1日目設定は日数の表示だけに効く', () => {
  const base = { date: civilDate(2016, 12, 11), countStartMode: 'oneBased' } as const;
  const count = (format: Parameters<typeof countOf>[1]) => countOf(base, format, today, 'feb28');
  assert.deepEqual(count('days'), { kind: 'ordinal', day: 3672 });
  assert.deepEqual(count('weeksDays'), { kind: 'weeksDays', weeks: 524, days: 3 });
  assert.deepEqual(count('monthsDays'), { kind: 'monthsDays', months: 120, days: 19 });
  assert.deepEqual(count('yearsMonthsDays'), { kind: 'yearsMonthsDays', years: 10, months: 0, days: 19 });
  assert.deepEqual(count('years'), { kind: 'years', years: 10 });
});

test('まだ来ていない日は、表示形式によらず残り日数', () => {
  const future = { date: civilDate(2027, 1, 1), countStartMode: 'oneBased' } as const;
  for (const format of ['days', 'weeksDays', 'years'] as const) {
    assert.deepEqual(countOf(future, format, today, 'feb28'), { kind: 'until', days: 2 });
  }
});

test('区分の初期値は、今日以前なら数え続ける日、未来なら予定日', () => {
  assert.equal(defaultCountKind(today, today), 'ongoing');
  assert.equal(defaultCountKind(civilDate(2026, 12, 31), today), 'scheduled');
});

test('節目の設定は、規則に直して戻しても変わらない', () => {
  const choice = { yearly: true, dayInterval: 500, exactDays: [777, 1111] };
  assert.deepEqual(targetsOf(rulesFrom(choice)), choice);
  assert.deepEqual(targetsOf(rulesFrom({ ...choice, exactDays: [1111, 777, 777] })), choice);
  const { recurrenceRules, milestoneRules } = rulesFrom(choice);
  assert.deepEqual([...recurrenceRules, ...milestoneRules].map((r) => r.ruleId), ['year-1', 'every-500', 'day-777', 'day-1111']);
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

const upcoming = { range: 'year', order: 'asc', query: '', leapDayPolicy: 'feb28' } as const;

test('近日の一覧：次に来る日ごとに1件。過ぎた予定日は出さず、来年より先の予定も「すべて」なら出す', () => {
  const events = [
    event('yearly', civilDate(2016, 12, 11), {}, { yearly: true }),
    event('days', civilDate(2016, 12, 11), {}, { yearly: true, dayInterval: 100 }),
    event('past', civilDate(2026, 12, 29), { countKind: 'scheduled' }),
    event('trip', civilDate(2028, 5, 1), { countKind: 'scheduled' }),
    event('today', today, { countKind: 'scheduled' }),
  ];
  const rows = (options: Partial<Parameters<typeof upcomingSections>[2]> = {}) =>
    upcomingSections(events, today, { ...upcoming, ...options }).flatMap((s) => s.data.map((i) => [i.event.id, i.next.daysUntil]));
  assert.deepEqual(rows(), [['today', 0], ['days', 29], ['yearly', 346], ['trip', 488]]);
  assert.deepEqual(rows({ order: 'desc' }).map(([id]) => id), ['trip', 'yearly', 'days', 'today']);
  assert.deepEqual(rows({ range: 'days30' }).map(([id]) => id), ['today', 'days']);
  assert.deepEqual(upcomingSections(events, today, upcoming).map((s) => s.key), ['2026-12', '2027-1', '2027-12', '2028-5']);
});

test('同じ日の周年と日数節目は1件にまとめ、両方の意味を残す', () => {
  const both = event('x', civilDate(2025, 12, 30), {}, { yearly: true, dayInterval: 365 });
  assert.deepEqual(nextTarget(both, today)?.occurrences.map((o) => o.kind), ['recurrence', 'milestone']);
});

const draft: Draft = { ...newDraft(today), title: '  はじめての旅行 ' };

test('下書き：題名と日付だけで保存でき、区分に応じた節目が付く', () => {
  const parsed = parseDraft(draft);
  assert.ok('content' in parsed);
  assert.equal(parsed.content.title, 'はじめての旅行');
  assert.deepEqual(targetsOf(parsed.content), { yearly: true, dayInterval: 100, exactDays: [] });
});

test('下書き：全角の数字や読点を受け付け、誤った欄を知らせる', () => {
  const parsed = parseDraft({ ...draft, dayInterval: '１０００', exactDays: '1111、 777,777' });
  assert.ok('content' in parsed);
  assert.deepEqual(targetsOf(parsed.content), { yearly: true, dayInterval: 1000, exactDays: [777, 1111] });
  assert.deepEqual(
    parseDraft({ ...draft, title: ' ', dayInterval: '0', exactDays: '100, x' }), { errors: ['title', 'dayInterval', 'exactDays'] },
  );
  for (const dayInterval of ['-1', '1.5', '9999999', 'abc']) assert.deepEqual(parseDraft({ ...draft, dayInterval }), { errors: ['dayInterval'] });
});

test('下書き：区分を変えると、手を加えていない節目だけ入れ替わる', () => {
  const scheduled = withKind(draft, 'scheduled');
  assert.deepEqual([scheduled.yearly, scheduled.dayInterval], [false, '']);
  assert.deepEqual(withKind(scheduled, 'ongoing'), draft);
  assert.equal(withKind({ ...draft, dayInterval: '500' }, 'scheduled').dayInterval, '500');
});

test('下書き：保存した内容を開いて、そのまま保存しても変わらない', () => {
  const { id: _, ...content } = event('x', civilDate(2020, 2, 29), { note: 'メモ', countStartMode: 'oneBased' }, { yearly: true, exactDays: [777] });
  assert.deepEqual(parseDraft(draftOf(content)), { content });
});
